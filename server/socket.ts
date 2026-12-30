import "dotenv/config";
import { createServer } from "http";
import { Server, Socket } from "socket.io";
import { verifyAccessToken } from "../lib/auth/jwt";
import { prisma } from "../lib/db/prisma";
import {
  sendMessage,
  markConversationAsRead,
} from "../lib/chat/conversation-manager";
import {
  updateParticipantRole,
  updateParticipantMedia,
  removeParticipant,
  submitQuestion,
  updateQuestionStatus,
  endLiveSession,
  requestJoinPrivateSession,
  reviewJoinRequest,
} from "../lib/live/live-service";
import { LiveParticipantRole, JoinRequestStatus, QuestionStatus } from "../generated/prisma/client";
import "dotenv/config";

const PORT = Number(process.env.SOCKET_PORT || 3001);

const httpServer = createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ status: "ok", service: "socket-server", timestamp: new Date() }));
});

const io = new Server(httpServer, {
  cors: {
    origin: process.env.NEXT_PUBLIC_APP_URL || "*",
    methods: ["GET", "POST"],
    credentials: true,
  },
  pingTimeout: 60000,
  pingInterval: 25000,
});

interface AuthenticatedSocket extends Socket {
  userId?: number;
  userRole?: string;
  userName?: string;
}

// Presence map: userId -> Set of socket IDs
const onlineUsers = new Map<number, Set<string>>();

// Rate limiting map: socketId -> count of events in current window
const eventRateLimits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(socketId: string, limit = 40, windowMs = 10000): boolean {
  const now = Date.now();
  const entry = eventRateLimits.get(socketId);
  if (!entry || now > entry.resetAt) {
    eventRateLimits.set(socketId, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) {
    return false;
  }
  entry.count++;
  return true;
}

// Authentication Middleware
io.use((socket: AuthenticatedSocket, next) => {
  try {
    let token =
      socket.handshake.auth?.token ||
      socket.handshake.headers?.authorization?.replace("Bearer ", "");

    if (!token && socket.handshake.headers?.cookie) {
      const match = socket.handshake.headers.cookie
        .split(";")
        .map((c) => c.trim())
        .find((c) => c.startsWith("accessToken="));
      if (match) {
        token = decodeURIComponent(match.split("=")[1]);
      }
    }

    if (!token) {
      return next(new Error("AUTHENTICATION_REQUIRED"));
    }

    const payload = verifyAccessToken(token);
    socket.userId = payload.userId;
    socket.userRole = payload.role;
    next();
  } catch (err: any) {
    return next(new Error("INVALID_TOKEN"));
  }
});

io.on("connection", async (socket: AuthenticatedSocket) => {
  const userId = socket.userId;
  if (!userId) {
    socket.disconnect(true);
    return;
  }

  // Register online status
  let userSockets = onlineUsers.get(userId);
  if (!userSockets) {
    userSockets = new Set();
    onlineUsers.set(userId, userSockets);
  }
  userSockets.add(socket.id);

  // Join personal room for private notifications
  socket.join(`user:${userId}`);

  // Broadcast user online status
  io.emit("presence:user_online", { userId, isOnline: true });

  // Client requests check of list of user IDs' online status
  socket.on("presence:check", (userIds: number[], callback) => {
    if (typeof callback === "function" && Array.isArray(userIds)) {
      const statusMap: Record<number, boolean> = {};
      userIds.forEach((id) => {
        statusMap[id] = (onlineUsers.get(id)?.size ?? 0) > 0;
      });
      callback(statusMap);
    }
  });

  // ==========================================
  // Chat Events
  // ==========================================

  socket.on("chat:join_conversation", (conversationId: number) => {
    socket.join(`conversation:${conversationId}`);
  });

  socket.on("chat:leave_conversation", (conversationId: number) => {
    socket.leave(`conversation:${conversationId}`);
  });

  socket.on("chat:typing", ({ conversationId, isTyping }: { conversationId: number; isTyping: boolean }) => {
    socket.to(`conversation:${conversationId}`).emit("chat:user_typing", {
      conversationId,
      userId,
      isTyping,
    });
  });

  socket.on("chat:send_message", async (data, callback) => {
    if (!checkRateLimit(socket.id)) {
      if (typeof callback === "function") callback({ success: false, error: "RATE_LIMITED: يرجى الانتظار قليلاً قبل الإرسال مجدداً." });
      return;
    }

    try {
      const savedMessage = await sendMessage(userId, data);

      // Broadcast to active conversation room
      io.to(`conversation:${savedMessage.conversationId}`).emit("chat:new_message", savedMessage);

      // Also notify recipient's personal room for badge / toast updates
      const conv = await prisma.conversation.findUnique({
        where: { id: savedMessage.conversationId },
        include: { participants: { select: { userId: true } } },
      });

      conv?.participants.forEach((p) => {
        if (p.userId !== userId) {
          io.to(`user:${p.userId}`).emit("chat:message_notification", {
            conversationId: savedMessage.conversationId,
            message: savedMessage,
          });
        }
      });

      if (typeof callback === "function") callback({ success: true, message: savedMessage });
    } catch (err: any) {
      if (typeof callback === "function") callback({ success: false, error: err.message });
    }
  });

  socket.on("chat:mark_read", async ({ conversationId }: { conversationId: number }) => {
    try {
      await markConversationAsRead(conversationId, userId);
      socket.to(`conversation:${conversationId}`).emit("chat:messages_read", {
        conversationId,
        readerId: userId,
        readAt: new Date(),
      });
    } catch (err) {
      console.error("Error marking read:", err);
    }
  });

  // ==========================================
  // Live Streaming Events
  // ==========================================

  socket.on("live:join_room", async ({ sessionId }: { sessionId: number }, callback) => {
    const room = `live:${sessionId}`;
    socket.join(room);

    // Get current participant count
    const session = await prisma.liveSession.findUnique({
      where: { id: sessionId },
      include: {
        participants: { where: { leftAt: null } },
      },
    });

    const viewerCount = session?.participants.length ?? 0;
    io.to(room).emit("live:viewer_count", { sessionId, count: viewerCount });

    if (typeof callback === "function") callback({ success: true, viewerCount });
  });

  socket.on("live:leave_room", async ({ sessionId }: { sessionId: number }) => {
    const room = `live:${sessionId}`;
    socket.leave(room);

    await prisma.liveSessionParticipant.updateMany({
      where: { sessionId, userId, leftAt: null },
      data: { leftAt: new Date() },
    });

    const activeCount = await prisma.liveSessionParticipant.count({
      where: { sessionId, leftAt: null },
    });

    io.to(room).emit("live:viewer_count", { sessionId, count: activeCount });
  });

  // Private stream join request from student
  socket.on("live:request_join", async ({ sessionId }: { sessionId: number }, callback) => {
    try {
      const request = await requestJoinPrivateSession(sessionId, userId);
      const session = await prisma.liveSession.findUnique({ where: { id: sessionId }, select: { instructorId: true } });

      if (session) {
        // Notify instructor in real-time
        io.to(`user:${session.instructorId}`).emit("live:new_join_request", {
          sessionId,
          request,
        });
      }

      if (typeof callback === "function") callback({ success: true, request });
    } catch (err: any) {
      if (typeof callback === "function") callback({ success: false, error: err.message });
    }
  });

  // Instructor approves or rejects private stream join request
  socket.on("live:review_join_request", async ({ sessionId, requestId, status }: { sessionId: number; requestId: number; status: JoinRequestStatus }, callback) => {
    try {
      const updated = await reviewJoinRequest(sessionId, userId, requestId, status);

      // Notify the requesting student
      io.to(`user:${updated.studentId}`).emit("live:join_request_reviewed", {
        sessionId,
        status: updated.status,
      });

      if (typeof callback === "function") callback({ success: true, updated });
    } catch (err: any) {
      if (typeof callback === "function") callback({ success: false, error: err.message });
    }
  });

  // Student requests to participate with audio/video (raise hand)
  socket.on("live:request_speak", async ({ sessionId }: { sessionId: number }, callback) => {
    try {
      const session = await prisma.liveSession.findUnique({
        where: { id: sessionId },
        select: { instructorId: true },
      });

      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, username: true, profileImageUrl: true },
      });

      if (session) {
        io.to(`user:${session.instructorId}`).emit("live:student_speak_request", {
          sessionId,
          student: user,
        });
      }

      if (typeof callback === "function") callback({ success: true });
    } catch (err: any) {
      if (typeof callback === "function") callback({ success: false, error: err.message });
    }
  });

  // Instructor manages student speaking role (strictly max 3 students)
  socket.on("live:set_participant_role", async ({ sessionId, studentId, role }: { sessionId: number; studentId: number; role: LiveParticipantRole }, callback) => {
    try {
      const updated = await updateParticipantRole(sessionId, userId, studentId, role);

      // Notify the student
      io.to(`user:${studentId}`).emit("live:my_role_updated", {
        sessionId,
        role: updated.role,
      });

      // Broadcast updated participant role to room
      io.to(`live:${sessionId}`).emit("live:participant_role_changed", {
        sessionId,
        userId: studentId,
        role: updated.role,
        user: updated.user,
      });

      if (typeof callback === "function") callback({ success: true, updated });
    } catch (err: any) {
      if (typeof callback === "function") callback({ success: false, error: err.message });
    }
  });

  // Instructor or participant changes media state (mute, camera, screen share)
  socket.on("live:set_media_state", async ({ sessionId, targetUserId, isMuted, isCameraOff, isScreenSharing }: { sessionId: number; targetUserId?: number; isMuted?: boolean; isCameraOff?: boolean; isScreenSharing?: boolean }, callback) => {
    try {
      const targetId = targetUserId ?? userId;
      const updated = await updateParticipantMedia(sessionId, userId, targetId, { isMuted, isCameraOff, isScreenSharing });

      // Broadcast media state change to all attendees
      io.to(`live:${sessionId}`).emit("live:participant_media_changed", {
        sessionId,
        userId: targetId,
        isMuted: updated.isMuted,
        isCameraOff: updated.isCameraOff,
        isScreenSharing: updated.isScreenSharing,
      });

      if (typeof callback === "function") callback({ success: true });
    } catch (err: any) {
      if (typeof callback === "function") callback({ success: false, error: err.message });
    }
  });

  // Instructor removes participant
  socket.on("live:remove_user", async ({ sessionId, targetUserId }: { sessionId: number; targetUserId: number }, callback) => {
    try {
      await removeParticipant(sessionId, userId, targetUserId);

      io.to(`user:${targetUserId}`).emit("live:kicked_from_session", { sessionId });
      io.to(`live:${sessionId}`).emit("live:user_removed", { sessionId, userId: targetUserId });

      if (typeof callback === "function") callback({ success: true });
    } catch (err: any) {
      if (typeof callback === "function") callback({ success: false, error: err.message });
    }
  });

  // Student submits question in live stream
  socket.on("live:submit_question", async ({ sessionId, question }: { sessionId: number; question: string }, callback) => {
    if (!checkRateLimit(socket.id, 10, 10000)) {
      if (typeof callback === "function") callback({ success: false, error: "RATE_LIMITED: يرجى الانتظار قبل إرسال سؤال جديد." });
      return;
    }

    try {
      const created = await submitQuestion(sessionId, userId, question);
      const session = await prisma.liveSession.findUnique({ where: { id: sessionId }, select: { instructorId: true } });

      // REAL-TIME: Deliver question directly to instructor ONLY!
      if (session) {
        io.to(`user:${session.instructorId}`).emit("live:new_question_received", {
          sessionId,
          question: created,
        });
      }

      if (typeof callback === "function") callback({ success: true, question: created });
    } catch (err: any) {
      if (typeof callback === "function") callback({ success: false, error: err.message });
    }
  });

  // Instructor spotlights (features) a question to ALL viewers or marks it answered
  socket.on("live:update_question_status", async ({ sessionId, questionId, status }: { sessionId: number; questionId: number; status: QuestionStatus }, callback) => {
    try {
      const updated = await updateQuestionStatus(sessionId, userId, questionId, status);

      // When featured or changed, broadcast to ALL attendees in the live room!
      io.to(`live:${sessionId}`).emit("live:question_spotlight_changed", {
        sessionId,
        featuredQuestion: status === QuestionStatus.FEATURED ? updated : null,
        questionId,
        status,
      });

      if (typeof callback === "function") callback({ success: true, updated });
    } catch (err: any) {
      if (typeof callback === "function") callback({ success: false, error: err.message });
    }
  });

  // Instructor ends live session
  socket.on("live:end_broadcast", async ({ sessionId }: { sessionId: number }, callback) => {
    try {
      const ended = await endLiveSession(sessionId, userId);

      io.to(`live:${sessionId}`).emit("live:broadcast_ended", { sessionId });

      if (typeof callback === "function") callback({ success: true, ended });
    } catch (err: any) {
      if (typeof callback === "function") callback({ success: false, error: err.message });
    }
  });

  // Disconnect handler
  socket.on("disconnect", () => {
    const userSet = onlineUsers.get(userId);
    if (userSet) {
      userSet.delete(socket.id);
      if (userSet.size === 0) {
        onlineUsers.delete(userId);
        io.emit("presence:user_offline", { userId, isOnline: false });
      }
    }
    eventRateLimits.delete(socket.id);
  });
});

httpServer.listen(PORT, () => {
  console.log(`[Socket.IO Server] running on http://localhost:${PORT}`);
});

export { io, httpServer };

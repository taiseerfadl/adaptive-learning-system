import { prisma } from "@/lib/db/prisma";
import { Role, UserStatus, ChatMessageStatus, ChatMessageType, ConversationType } from "@/generated/prisma/client";
import type { SendMessageInput } from "@/lib/validators/chat-schema";

export interface ChatParticipantSummary {
  id: number;
  name: string | null;
  username: string;
  role: Role;
  profileImageUrl: string | null;
  isOnline?: boolean;
}

export interface ConversationSummary {
  id: number;
  type: ConversationType;
  title: string | null;
  courseId: number | null;
  courseTitle?: string | null;
  otherParticipant: ChatParticipantSummary | null;
  lastMessage: {
    id: number;
    content: string | null;
    messageType: ChatMessageType;
    fileName: string | null;
    createdAt: Date;
    senderId: number;
    status: ChatMessageStatus;
  } | null;
  unreadCount: number;
  updatedAt: Date;
}

/**
 * Returns users that the current user has permission to chat with
 * based on role, institution, and search query.
 * Real live search: As letters are typed, matching instructors/students
 * appear dynamically to start messaging immediately.
 */
export async function getEligibleUsersForChat(
  userId: number,
  searchQuery: string = "",
): Promise<ChatParticipantSummary[]> {
  const currentUser = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      role: true,
      student: { select: { institutionId: true } },
      instructor: { select: { institutionId: true } },
    },
  });

  if (!currentUser) return [];

  const normalizedQuery = searchQuery.trim();

  // Role permissions for chat:
  // - Student can contact instructors (trainers) and fellow students
  // - Instructor can contact students and fellow instructors
  // - Institution / Admin can contact all users
  let targetRoles: Role[] = [Role.INSTRUCTOR, Role.STUDENT];
  if (currentUser.role === Role.STUDENT) {
    targetRoles = [Role.INSTRUCTOR, Role.STUDENT];
  } else if (currentUser.role === Role.INSTRUCTOR) {
    targetRoles = [Role.STUDENT, Role.INSTRUCTOR];
  } else {
    targetRoles = [Role.INSTRUCTOR, Role.STUDENT, Role.ADMIN, Role.INSTITUTION];
  }

  const whereClause: any = {
    id: { not: userId },
    status: UserStatus.ACTIVE,
    role: { in: targetRoles },
  };

  if (normalizedQuery.length > 0) {
    whereClause.OR = [
      { name: { contains: normalizedQuery } },
      { username: { contains: normalizedQuery } },
      { email: { contains: normalizedQuery } },
    ];
  }

  const users = await prisma.user.findMany({
    where: whereClause,
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      profileImageUrl: true,
    },
    orderBy: [
      { role: "asc" }, // INSTRUCTOR first, then STUDENT
      { name: "asc" },
    ],
    take: 30,
  });

  return users;
}

/**
 * Get all conversations for a user with unread count and latest message
 */
export async function getUserConversations(userId: number): Promise<ConversationSummary[]> {
  const participations = await prisma.conversationParticipant.findMany({
    where: { userId },
    include: {
      conversation: {
        include: {
          course: {
            select: { id: true, title: true },
          },
          participants: {
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  username: true,
                  role: true,
                  profileImageUrl: true,
                },
              },
            },
          },
          messages: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: {
              id: true,
              content: true,
              messageType: true,
              fileName: true,
              createdAt: true,
              senderId: true,
              status: true,
            },
          },
        },
      },
    },
    orderBy: {
      conversation: {
        updatedAt: "desc",
      },
    },
  });

  const summaries: ConversationSummary[] = await Promise.all(
    participations.map(async (p) => {
      const conv = p.conversation;
      const otherPart = conv.participants.find((cp) => cp.userId !== userId);
      const lastMsg = conv.messages[0] ?? null;

      // Count unread messages sent after user's lastReadAt
      const unreadCount = await prisma.chatMessage.count({
        where: {
          conversationId: conv.id,
          senderId: { not: userId },
          createdAt: p.lastReadAt ? { gt: p.lastReadAt } : undefined,
        },
      });

      return {
        id: conv.id,
        type: conv.type,
        title: conv.title,
        courseId: conv.courseId,
        courseTitle: conv.course?.title ?? null,
        otherParticipant: otherPart?.user ?? null,
        lastMessage: lastMsg,
        unreadCount,
        updatedAt: conv.updatedAt,
      };
    })
  );

  return summaries;
}

/**
 * Get or create a 1-on-1 direct conversation between two users
 */
export async function getOrCreateDirectConversation(
  userId: number,
  targetUserId: number,
  courseId?: number | null,
): Promise<{ id: number; isNew: boolean }> {
  if (userId === targetUserId) {
    throw new Error("لا يمكن إنشاء محادثة مع نفسك.");
  }

  // Find existing 1-on-1 conversation
  const existing = await prisma.conversation.findFirst({
    where: {
      type: ConversationType.DIRECT,
      AND: [
        { participants: { some: { userId } } },
        { participants: { some: { userId: targetUserId } } },
      ],
    },
    select: { id: true },
  });

  if (existing) {
    return { id: existing.id, isNew: false };
  }

  // Create new conversation with both participants
  const newConversation = await prisma.conversation.create({
    data: {
      type: ConversationType.DIRECT,
      courseId: courseId ?? null,
      participants: {
        create: [
          { userId },
          { userId: targetUserId },
        ],
      },
    },
    select: { id: true },
  });

  return { id: newConversation.id, isNew: true };
}

/**
 * Fetch messages for a specific conversation with verification
 */
export async function getConversationMessages(
  conversationId: number,
  userId: number,
  limit: number = 60,
) {
  // Check access
  const isParticipant = await prisma.conversationParticipant.findUnique({
    where: {
      conversationId_userId: {
        conversationId,
        userId,
      },
    },
  });

  if (!isParticipant) {
    throw new Error("FORBIDDEN: ليس لديك صلاحية الوصول لهذه المحادثة.");
  }

  const messages = await prisma.chatMessage.findMany({
    where: { conversationId },
    orderBy: { createdAt: "asc" },
    take: limit,
    include: {
      sender: {
        select: {
          id: true,
          name: true,
          username: true,
          profileImageUrl: true,
          role: true,
        },
      },
      replyTo: {
        select: {
          id: true,
          content: true,
          senderId: true,
          fileName: true,
        },
      },
      readReceipts: {
        select: {
          userId: true,
          readAt: true,
        },
      },
    },
  });

  return messages;
}

/**
 * Send a message within a conversation
 */
export async function sendMessage(
  senderId: number,
  input: SendMessageInput,
) {
  let conversationId = input.conversationId;

  if (!conversationId && input.recipientId) {
    const direct = await getOrCreateDirectConversation(senderId, input.recipientId);
    conversationId = direct.id;
  }

  if (!conversationId) {
    throw new Error("محادثة غير محددة.");
  }

  // Verify participant
  const participant = await prisma.conversationParticipant.findUnique({
    where: {
      conversationId_userId: {
        conversationId,
        userId: senderId,
      },
    },
  });

  if (!participant) {
    throw new Error("FORBIDDEN: لست مشاركاً في هذه المحادثة.");
  }

  const message = await prisma.$transaction(async (tx) => {
    const created = await tx.chatMessage.create({
      data: {
        conversationId,
        senderId,
        content: input.content?.trim() || null,
        messageType: input.messageType ?? ChatMessageType.TEXT,
        fileUrl: input.fileUrl || null,
        fileName: input.fileName || null,
        fileSize: input.fileSize || null,
        replyToId: input.replyToId || null,
        status: ChatMessageStatus.SENT,
      },
      include: {
        sender: {
          select: {
            id: true,
            name: true,
            username: true,
            profileImageUrl: true,
            role: true,
          },
        },
        replyTo: {
          select: {
            id: true,
            content: true,
            senderId: true,
            fileName: true,
          },
        },
      },
    });

    // Update conversation updatedAt
    await tx.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });

    // Update sender's lastReadAt
    await tx.conversationParticipant.update({
      where: {
        conversationId_userId: {
          conversationId,
          userId: senderId,
        },
      },
      data: { lastReadAt: new Date() },
    });

    return created;
  });

  return message;
}

/**
 * Mark messages in a conversation as read by the user
 */
export async function markConversationAsRead(
  conversationId: number,
  userId: number,
) {
  const participant = await prisma.conversationParticipant.findUnique({
    where: {
      conversationId_userId: {
        conversationId,
        userId,
      },
    },
  });

  if (!participant) return;

  const now = new Date();

  await prisma.$transaction([
    prisma.conversationParticipant.update({
      where: {
        conversationId_userId: {
          conversationId,
          userId,
        },
      },
      data: { lastReadAt: now },
    }),
    prisma.chatMessage.updateMany({
      where: {
        conversationId,
        senderId: { not: userId },
        status: { in: [ChatMessageStatus.SENT, ChatMessageStatus.DELIVERED] },
      },
      data: { status: ChatMessageStatus.READ },
    }),
  ]);
}

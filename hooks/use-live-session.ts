"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { getSocket } from "@/lib/chat/socket-client";
import { Room, RoomEvent, Track, RemoteTrack, RemoteParticipant, LocalParticipant } from "livekit-client";
import type { Socket } from "socket.io-client";

export interface LiveUser {
  id: number;
  name: string | null;
  username: string;
  profileImageUrl: string | null;
}

export interface LiveQuestion {
  id: number;
  sessionId: number;
  studentId: number;
  question: string;
  status: "NEW" | "FEATURED" | "ANSWERED";
  createdAt: string;
  student: LiveUser;
}

export interface JoinRequest {
  id: number;
  sessionId: number;
  studentId: number;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  requestedAt: string;
  student: LiveUser;
}

export interface LiveSessionData {
  id: number;
  roomCode: string;
  title: string;
  description: string | null;
  type: "PUBLIC" | "PRIVATE";
  status: "SCHEDULED" | "LIVE" | "ENDED";
  instructorId: number;
  instructor: LiveUser;
  course: { id: number; title: string } | null;
  isOwner: boolean;
  joinPermission: "GRANTED" | "PENDING" | "REJECTED" | "REQUIRES_REQUEST";
  speakers: Array<{
    id: number;
    userId: number;
    role: "HOST" | "SPEAKER" | "VIEWER";
    isMuted: boolean;
    isCameraOff: boolean;
    isScreenSharing: boolean;
    user: LiveUser;
  }>;
  viewersCount: number;
  speakerLimit: number;
}

export function useLiveSession(sessionId: number, currentUserId: number) {
  const [session, setSession] = useState<LiveSessionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // LiveKit WebRTC state
  const [liveKitRoom, setLiveKitRoom] = useState<Room | null>(null);
  const [isConnectedLiveKit, setIsConnectedLiveKit] = useState(false);
  const [localParticipantRole, setLocalParticipantRole] = useState<"HOST" | "SPEAKER" | "VIEWER">("VIEWER");
  const [isMicOn, setIsMicOn] = useState(false);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);

  // Questions and requests state
  const [allQuestions, setAllQuestions] = useState<LiveQuestion[]>([]);
  const [featuredQuestion, setFeaturedQuestion] = useState<LiveQuestion | null>(null);
  const [joinRequests, setJoinRequests] = useState<JoinRequest[]>([]);
  const [viewerCount, setViewerCount] = useState(1);
  const [raisedHands, setRaisedHands] = useState<LiveUser[]>([]);

  const socketRef = useRef<Socket | null>(null);
  const roomRef = useRef<Room | null>(null);

  // Fetch session details
  const fetchSession = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/live/${sessionId}`);
      const data = await res.json();
      if (data.success && data.session) {
        setSession(data.session);
        setViewerCount(data.session.viewersCount || 1);
        const mySpeaker = data.session.speakers?.find((s: any) => s.userId === currentUserId);
        if (data.session.isOwner) {
          setLocalParticipantRole("HOST");
        } else if (mySpeaker) {
          setLocalParticipantRole("SPEAKER");
        } else {
          setLocalParticipantRole("VIEWER");
        }
      } else {
        setError(data.error || "تعذر تحميل تفاصيل البث المباشر.");
      }
    } catch (err: any) {
      setError(err.message || "حدث خطأ أثناء تحميل البث.");
    } finally {
      setLoading(false);
    }
  }, [sessionId, currentUserId]);

  // Fetch questions
  const fetchQuestions = useCallback(async () => {
    try {
      const res = await fetch(`/api/live/${sessionId}/questions`);
      const data = await res.json();
      if (data.success) {
        setAllQuestions(data.all || []);
        setFeaturedQuestion(data.featured || null);
      }
    } catch (err) {
      console.error("Error fetching questions:", err);
    }
  }, [sessionId]);

  // Fetch join requests (for instructor)
  const fetchJoinRequests = useCallback(async () => {
    try {
      const res = await fetch(`/api/live/${sessionId}/join-request`);
      const data = await res.json();
      if (data.success && Array.isArray(data.requests)) {
        setJoinRequests(data.requests);
      }
    } catch (err) {
      console.error("Error fetching join requests:", err);
    }
  }, [sessionId]);

  // Connect to LiveKit Room
  const connectLiveKit = useCallback(async (role: "HOST" | "SPEAKER" | "VIEWER" = "VIEWER") => {
    try {
      // Disconnect any existing room
      if (roomRef.current) {
        await roomRef.current.disconnect();
      }

      // Request token from backend
      const res = await fetch(`/api/live/${sessionId}/token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });

      const tokenData = await res.json();
      if (!tokenData.success) {
        throw new Error(tokenData.error || "فشل الحصول على رمز البث المباشر.");
      }

      const room = new Room({
        adaptiveStream: true,
        dynacast: true,
      });

      roomRef.current = room;

      room.on(RoomEvent.Connected, () => {
        setIsConnectedLiveKit(true);
      });

      room.on(RoomEvent.Disconnected, () => {
        setIsConnectedLiveKit(false);
      });

      // Connect to LiveKit SFU server
      await room.connect(tokenData.livekitUrl, tokenData.token);
      setLiveKitRoom(room);
      setLocalParticipantRole(tokenData.role);

      // If host or speaker, enable media if desired
      if (tokenData.canPublish) {
        try {
          await room.localParticipant.enableCameraAndMicrophone();
          setIsCameraOn(true);
          setIsMicOn(true);
        } catch (mediaErr) {
          console.warn("Could not auto-enable mic/camera:", mediaErr);
        }
      }
    } catch (err: any) {
      console.error("LiveKit connection error:", err);
      setError(err.message);
    }
  }, [sessionId]);

  // Socket.IO Setup
  useEffect(() => {
    let mounted = true;

    async function initSocket() {
      const socket = await getSocket();
      if (!mounted || !socket) return;
      socketRef.current = socket;

      // Join socket live room
      socket.emit("live:join_room", { sessionId }, (res: any) => {
        if (res?.viewerCount) setViewerCount(res.viewerCount);
      });

      // Realtime viewer count
      socket.on("live:viewer_count", ({ count }: { count: number }) => {
        if (mounted) setViewerCount(count);
      });

      // Realtime join requests (for instructor)
      socket.on("live:new_join_request", ({ request }: { request: JoinRequest }) => {
        if (mounted) {
          setJoinRequests((prev) => [request, ...prev.filter((r) => r.id !== request.id)]);
        }
      });

      // Join request review result (for student)
      socket.on("live:join_request_reviewed", ({ status }: { status: "ACCEPTED" | "REJECTED" }) => {
        if (mounted) {
          setSession((prev) =>
            prev ? { ...prev, joinPermission: status === "ACCEPTED" ? "GRANTED" : "REJECTED" } : null
          );
          if (status === "ACCEPTED") {
            connectLiveKit("VIEWER");
          }
        }
      });

      // Student raise hand / speak request (for instructor)
      socket.on("live:student_speak_request", ({ student }: { student: LiveUser }) => {
        if (mounted) {
          setRaisedHands((prev) => [...prev.filter((s) => s.id !== student.id), student]);
        }
      });

      // Participant role changed
      socket.on("live:participant_role_changed", ({ userId, role, user }: any) => {
        if (mounted) {
          if (userId === currentUserId) {
            setLocalParticipantRole(role);
            if (role === "SPEAKER") {
              connectLiveKit("SPEAKER");
            } else if (role === "VIEWER") {
              connectLiveKit("VIEWER");
            }
          }
          fetchSession();
        }
      });

      // Media changed by host
      socket.on("live:participant_media_changed", ({ userId, isMuted, isCameraOff, isScreenSharing }: any) => {
        if (mounted && userId === currentUserId && roomRef.current) {
          if (isMuted !== undefined) {
            roomRef.current.localParticipant.setMicrophoneEnabled(!isMuted);
            setIsMicOn(!isMuted);
          }
          if (isCameraOff !== undefined) {
            roomRef.current.localParticipant.setCameraEnabled(!isCameraOff);
            setIsCameraOn(!isCameraOff);
          }
        }
      });

      // Realtime question received (instructor only)
      socket.on("live:new_question_received", ({ question }: { question: LiveQuestion }) => {
        if (mounted) {
          setAllQuestions((prev) => [question, ...prev]);
        }
      });

      // Realtime question spotlight broadcast to all attendees
      socket.on("live:question_spotlight_changed", ({ featuredQuestion }: { featuredQuestion: LiveQuestion | null }) => {
        if (mounted) {
          setFeaturedQuestion(featuredQuestion);
        }
      });

      // Stream ended
      socket.on("live:broadcast_ended", () => {
        if (mounted) {
          setSession((prev) => (prev ? { ...prev, status: "ENDED" } : null));
          roomRef.current?.disconnect();
          setIsConnectedLiveKit(false);
        }
      });
    }

    fetchSession();
    fetchQuestions();
    initSocket();

    return () => {
      mounted = false;
      if (socketRef.current) {
        socketRef.current.emit("live:leave_room", { sessionId });
        socketRef.current.off("live:viewer_count");
        socketRef.current.off("live:new_join_request");
        socketRef.current.off("live:join_request_reviewed");
        socketRef.current.off("live:student_speak_request");
        socketRef.current.off("live:participant_role_changed");
        socketRef.current.off("live:participant_media_changed");
        socketRef.current.off("live:new_question_received");
        socketRef.current.off("live:question_spotlight_changed");
        socketRef.current.off("live:broadcast_ended");
      }
      roomRef.current?.disconnect();
    };
  }, [sessionId, currentUserId, fetchSession, fetchQuestions, connectLiveKit]);

  // When session is loaded and granted, connect automatically
  useEffect(() => {
    if (session && session.status === "LIVE" && session.joinPermission === "GRANTED" && !isConnectedLiveKit) {
      connectLiveKit(session.isOwner ? "HOST" : localParticipantRole);
    }
    if (session?.isOwner) {
      fetchJoinRequests();
    }
  }, [session, isConnectedLiveKit, connectLiveKit, fetchJoinRequests, localParticipantRole]);

  // Media controls
  const toggleMic = async () => {
    if (!roomRef.current) return;
    const nextState = !isMicOn;
    await roomRef.current.localParticipant.setMicrophoneEnabled(nextState);
    setIsMicOn(nextState);
  };

  const toggleCamera = async () => {
    if (!roomRef.current) return;
    const nextState = !isCameraOn;
    await roomRef.current.localParticipant.setCameraEnabled(nextState);
    setIsCameraOn(nextState);
  };

  const toggleScreenShare = async () => {
    if (!roomRef.current) return;
    const nextState = !isScreenSharing;
    await roomRef.current.localParticipant.setScreenShareEnabled(nextState);
    setIsScreenSharing(nextState);
  };

  // Student requests to join private stream
  const requestJoinPrivate = async () => {
    if (socketRef.current?.connected) {
      socketRef.current.emit("live:request_join", { sessionId }, (res: any) => {
        if (res?.success) {
          setSession((prev) => (prev ? { ...prev, joinPermission: "PENDING" } : null));
        }
      });
    } else {
      const res = await fetch(`/api/live/${sessionId}/join-request`, { method: "POST" });
      const data = await res.json();
      if (data.success) {
        setSession((prev) => (prev ? { ...prev, joinPermission: "PENDING" } : null));
      }
    }
  };

  // Student requests to speak (raise hand)
  const requestToSpeak = () => {
    if (socketRef.current?.connected) {
      socketRef.current.emit("live:request_speak", { sessionId });
    }
  };

  // Student leaves speech mode back to viewer
  const leaveSpeechMode = async () => {
    await fetch(`/api/live/${sessionId}/participant`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId: currentUserId, role: "VIEWER" }),
    });
    setLocalParticipantRole("VIEWER");
    connectLiveKit("VIEWER");
  };

  // Instructor approves / rejects join request
  const reviewJoin = async (requestId: number, status: "ACCEPTED" | "REJECTED") => {
    if (socketRef.current?.connected) {
      socketRef.current.emit("live:review_join_request", { sessionId, requestId, status }, (res: any) => {
        if (res?.success) {
          setJoinRequests((prev) => prev.filter((r) => r.id !== requestId));
        }
      });
    } else {
      await fetch(`/api/live/${sessionId}/join-request`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, status }),
      });
      setJoinRequests((prev) => prev.filter((r) => r.id !== requestId));
    }
  };

  // Instructor promotes or demotes student (strictly max 3 students enforced on server)
  const setStudentSpeakerRole = async (studentId: number, role: "SPEAKER" | "VIEWER") => {
    const res = await fetch(`/api/live/${sessionId}/participant`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId, role }),
    });
    const data = await res.json();
    if (!data.success) {
      alert(data.error || "فشل تعديل حالة المشارك");
      return;
    }
    setRaisedHands((prev) => prev.filter((s) => s.id !== studentId));
    if (socketRef.current?.connected) {
      socketRef.current.emit("live:set_participant_role", { sessionId, studentId, role });
    }
    fetchSession();
  };

  // Instructor controls participant media
  const controlParticipantMedia = async (targetUserId: number, mediaState: { isMuted?: boolean; isCameraOff?: boolean }) => {
    await fetch(`/api/live/${sessionId}/participant`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetUserId, ...mediaState }),
    });
    if (socketRef.current?.connected) {
      socketRef.current.emit("live:set_media_state", { sessionId, targetUserId, ...mediaState });
    }
  };

  // Instructor removes participant
  const removeUser = async (targetUserId: number) => {
    await fetch(`/api/live/${sessionId}/participant?userId=${targetUserId}`, { method: "DELETE" });
    if (socketRef.current?.connected) {
      socketRef.current.emit("live:remove_user", { sessionId, targetUserId });
    }
    fetchSession();
  };

  // Student submits question
  const sendQuestion = async (questionText: string) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit("live:submit_question", { sessionId, question: questionText }, (res: any) => {
        if (res?.success) {
          setAllQuestions((prev) => [res.question, ...prev]);
        }
      });
    } else {
      const res = await fetch(`/api/live/${sessionId}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: questionText }),
      });
      const data = await res.json();
      if (data.success && data.question) {
        setAllQuestions((prev) => [data.question, ...prev]);
      }
    }
  };

  // Instructor spotlights question to all attendees or marks answered
  const spotlightQuestion = async (questionId: number, status: "FEATURED" | "ANSWERED" | "NEW") => {
    const res = await fetch(`/api/live/${sessionId}/questions`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId, status }),
    });
    const data = await res.json();
    if (data.success) {
      setAllQuestions((prev) =>
        prev.map((q) => (q.id === questionId ? { ...q, status } : status === "FEATURED" && q.status === "FEATURED" ? { ...q, status: "NEW" } : q))
      );
      if (status === "FEATURED") {
        setFeaturedQuestion(data.question);
      } else if (featuredQuestion?.id === questionId) {
        setFeaturedQuestion(null);
      }

      if (socketRef.current?.connected) {
        socketRef.current.emit("live:update_question_status", { sessionId, questionId, status });
      }
    }
  };

  // Instructor ends broadcast
  const endBroadcast = async () => {
    if (confirm("هل أنت متأكد من رغبتك في إنهاء البث المباشر للجميع؟")) {
      await fetch(`/api/live/${sessionId}/end`, { method: "POST" });
      if (socketRef.current?.connected) {
        socketRef.current.emit("live:end_broadcast", { sessionId });
      }
      setSession((prev) => (prev ? { ...prev, status: "ENDED" } : null));
      roomRef.current?.disconnect();
      setIsConnectedLiveKit(false);
    }
  };

  return {
    session,
    loading,
    error,
    liveKitRoom,
    isConnectedLiveKit,
    localParticipantRole,
    isMicOn,
    isCameraOn,
    isScreenSharing,
    viewerCount,
    allQuestions,
    featuredQuestion,
    joinRequests,
    raisedHands,
    toggleMic,
    toggleCamera,
    toggleScreenShare,
    requestJoinPrivate,
    requestToSpeak,
    leaveSpeechMode,
    reviewJoin,
    setStudentSpeakerRole,
    controlParticipantMedia,
    removeUser,
    sendQuestion,
    spotlightQuestion,
    endBroadcast,
    refetchSession: fetchSession,
  };
}

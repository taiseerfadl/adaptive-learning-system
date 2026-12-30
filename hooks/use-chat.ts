"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { getSocket } from "@/lib/chat/socket-client";
import type { Socket } from "socket.io-client";

export interface ChatParticipant {
  id: number;
  name: string | null;
  username: string;
  role: string;
  profileImageUrl: string | null;
  isOnline?: boolean;
}

export interface ChatMessageItem {
  id: number;
  conversationId: number;
  senderId: number;
  content: string | null;
  messageType: "TEXT" | "IMAGE" | "FILE" | "SYSTEM";
  fileUrl: string | null;
  fileName: string | null;
  fileSize: number | null;
  status: "SENT" | "DELIVERED" | "READ";
  replyToId: number | null;
  createdAt: string;
  sender: ChatParticipant;
  replyTo?: {
    id: number;
    content: string | null;
    senderId: number;
    fileName: string | null;
  } | null;
}

export interface ConversationItem {
  id: number;
  type: "DIRECT" | "GROUP" | "COURSE";
  title: string | null;
  courseId: number | null;
  courseTitle: string | null;
  otherParticipant: ChatParticipant | null;
  lastMessage: {
    id: number;
    content: string | null;
    messageType: "TEXT" | "IMAGE" | "FILE" | "SYSTEM";
    fileName: string | null;
    createdAt: string;
    senderId: number;
    status: "SENT" | "DELIVERED" | "READ";
  } | null;
  unreadCount: number;
  updatedAt: string;
}

export function useChat(initialConversationId?: number | null) {
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeId, setActiveId] = useState<number | null>(initialConversationId ?? null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [eligibleUsers, setEligibleUsers] = useState<ChatParticipant[]>([]);
  const [onlineStatusMap, setOnlineStatusMap] = useState<Record<number, boolean>>({});
  const [isTypingMap, setIsTypingMap] = useState<Record<number, boolean>>({});
  const socketRef = useRef<Socket | null>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Fetch all conversations
  const fetchConversations = useCallback(async () => {
    try {
      setLoadingConversations(true);
      const res = await fetch("/api/chat");
      const data = await res.json();
      if (data.success && Array.isArray(data.conversations)) {
        setConversations(data.conversations);

        // Check online status for other participants
        const otherUserIds = data.conversations
          .map((c: ConversationItem) => c.otherParticipant?.id)
          .filter(Boolean) as number[];

        if (socketRef.current?.connected && otherUserIds.length > 0) {
          socketRef.current.emit("presence:check", otherUserIds, (statuses: Record<number, boolean>) => {
            setOnlineStatusMap((prev) => ({ ...prev, ...statuses }));
          });
        }
      }
    } catch (err) {
      console.error("Error fetching conversations:", err);
    } finally {
      setLoadingConversations(false);
    }
  }, []);

  // Fetch messages for active conversation
  const fetchMessages = useCallback(async (convId: number) => {
    try {
      setLoadingMessages(true);
      const res = await fetch(`/api/chat/${convId}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.messages)) {
        setMessages(data.messages);
      }
    } catch (err) {
      console.error("Error fetching messages:", err);
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  // Mark conversation as read
  const markAsRead = useCallback(async (convId: number) => {
    try {
      await fetch("/api/chat/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: convId }),
      });

      if (socketRef.current?.connected) {
        socketRef.current.emit("chat:mark_read", { conversationId: convId });
      }

      setConversations((prev) =>
        prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c))
      );
    } catch (err) {
      console.error("Error marking as read:", err);
    }
  }, []);

  // Setup Socket.IO listener
  useEffect(() => {
    let mounted = true;

    async function initSocket() {
      const socket = await getSocket();
      if (!mounted || !socket) return;
      socketRef.current = socket;

      // Realtime incoming messages
      socket.on("chat:new_message", (newMsg: ChatMessageItem) => {
        if (!mounted) return;

        setMessages((prev) => {
          if (newMsg.conversationId === activeId) {
            // Prevent duplicate message if already added optimistically
            const exists = prev.some((m) => m.id === newMsg.id);
            if (exists) return prev;
            return [...prev, newMsg];
          }
          return prev;
        });

        // Update last message in conversations list
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id === newMsg.conversationId) {
              const isCurrentActive = c.id === activeId;
              return {
                ...c,
                lastMessage: {
                  id: newMsg.id,
                  content: newMsg.content,
                  messageType: newMsg.messageType,
                  fileName: newMsg.fileName,
                  createdAt: newMsg.createdAt,
                  senderId: newMsg.senderId,
                  status: newMsg.status,
                },
                unreadCount: isCurrentActive ? 0 : c.unreadCount + 1,
                updatedAt: newMsg.createdAt,
              };
            }
            return c;
          })
        );

        if (newMsg.conversationId === activeId) {
          markAsRead(activeId);
        }
      });

      // Presence updates
      socket.on("presence:user_online", ({ userId }: { userId: number }) => {
        if (mounted) setOnlineStatusMap((prev) => ({ ...prev, [userId]: true }));
      });

      socket.on("presence:user_offline", ({ userId }: { userId: number }) => {
        if (mounted) setOnlineStatusMap((prev) => ({ ...prev, [userId]: false }));
      });

      // Typing indicators
      socket.on("chat:user_typing", ({ conversationId, userId, isTyping }: { conversationId: number; userId: number; isTyping: boolean }) => {
        if (mounted && conversationId === activeId) {
          setIsTypingMap((prev) => ({ ...prev, [userId]: isTyping }));
        }
      });

      // Read receipts
      socket.on("chat:messages_read", ({ conversationId }: { conversationId: number }) => {
        if (mounted && conversationId === activeId) {
          setMessages((prev) =>
            prev.map((m) => ({ ...m, status: "READ" }))
          );
        }
      });
    }

    initSocket();
    fetchConversations();

    return () => {
      mounted = false;
      if (socketRef.current) {
        socketRef.current.off("chat:new_message");
        socketRef.current.off("presence:user_online");
        socketRef.current.off("presence:user_offline");
        socketRef.current.off("chat:user_typing");
        socketRef.current.off("chat:messages_read");
      }
    };
  }, [fetchConversations, activeId, markAsRead]);

  // When active conversation changes
  useEffect(() => {
    if (activeId) {
      fetchMessages(activeId);
      markAsRead(activeId);

      if (socketRef.current?.connected) {
        socketRef.current.emit("chat:join_conversation", activeId);
      }

      return () => {
        if (socketRef.current?.connected) {
          socketRef.current.emit("chat:leave_conversation", activeId);
        }
      };
    } else {
      setMessages([]);
    }
  }, [activeId, fetchMessages, markAsRead]);

  // Send message
  const sendMessage = async (params: {
    content?: string;
    fileUrl?: string | null;
    fileName?: string | null;
    fileSize?: number | null;
    messageType?: "TEXT" | "IMAGE" | "FILE";
    replyToId?: number | null;
    recipientId?: number;
  }) => {
    const payload = {
      conversationId: activeId ?? undefined,
      recipientId: params.recipientId,
      content: params.content,
      fileUrl: params.fileUrl,
      fileName: params.fileName,
      fileSize: params.fileSize,
      messageType: params.messageType ?? (params.fileUrl ? (params.fileUrl.match(/\.(png|jpe?g|webp|gif)$/i) ? "IMAGE" : "FILE") : "TEXT"),
      replyToId: params.replyToId,
    };

    // Try socket first if connected
    if (socketRef.current?.connected && activeId) {
      socketRef.current.emit("chat:send_message", payload, (response: any) => {
        if (!response?.success) {
          console.warn("Socket send fallback to API:", response?.error);
          fallbackHttpSend(payload);
        }
      });
    } else {
      await fallbackHttpSend(payload);
    }
  };

  const fallbackHttpSend = async (payload: any) => {
    try {
      const res = await fetch("/api/chat/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success && data.message) {
        setMessages((prev) => {
          const exists = prev.some((m) => m.id === data.message.id);
          return exists ? prev : [...prev, data.message];
        });
        if (!activeId) {
          setActiveId(data.message.conversationId);
        }
        fetchConversations();
      }
    } catch (err) {
      console.error("Error in fallbackHttpSend:", err);
    }
  };

  // Upload attachment
  const uploadFile = async (file: File) => {
    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch("/api/chat/upload", {
      method: "POST",
      body: formData,
    });
    const data = await res.json();
    if (!data.success) {
      throw new Error(data.error || "فشل رفع الملف");
    }
    return data;
  };

  // Search eligible users
  const fetchEligibleUsers = async (query = "") => {
    try {
      const res = await fetch(`/api/chat/users?query=${encodeURIComponent(query)}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.users)) {
        setEligibleUsers(data.users);
      }
    } catch (err) {
      console.error("Error fetching eligible users:", err);
    }
  };

  // Start new conversation
  const startConversation = async (recipientId: number, courseId?: number | null) => {
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientId, courseId }),
      });
      const data = await res.json();
      if (data.success && data.conversationId) {
        await fetchConversations();
        setActiveId(data.conversationId);
        return data.conversationId;
      }
    } catch (err) {
      console.error("Error starting conversation:", err);
    }
    return null;
  };

  // Emit typing indicator
  const setTyping = (typing: boolean) => {
    if (!activeId || !socketRef.current?.connected) return;

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    socketRef.current.emit("chat:typing", {
      conversationId: activeId,
      isTyping: typing,
    });

    if (typing) {
      typingTimeoutRef.current = setTimeout(() => {
        socketRef.current?.emit("chat:typing", {
          conversationId: activeId,
          isTyping: false,
        });
      }, 2500);
    }
  };

  const activeConversation = conversations.find((c) => c.id === activeId) ?? null;

  return {
    conversations,
    activeId,
    setActiveId,
    activeConversation,
    messages,
    loadingConversations,
    loadingMessages,
    eligibleUsers,
    onlineStatusMap,
    isTypingMap,
    sendMessage,
    uploadFile,
    fetchConversations,
    fetchEligibleUsers,
    startConversation,
    setTyping,
  };
}

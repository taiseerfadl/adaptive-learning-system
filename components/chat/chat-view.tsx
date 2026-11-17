"use client";

import React, { useState, useRef, useEffect, useTransition } from "react";
import { useChat, ChatMessageItem, ConversationItem, ChatParticipant } from "@/hooks/use-chat";
import {
  Send,
  Paperclip,
  Search,
  Plus,
  Check,
  CheckCheck,
  FileText,
  Image as ImageIcon,
  User as UserIcon,
  X,
  ArrowRight,
  Download,
  Loader2,
  MessageSquarePlus,
  GraduationCap,
  Sparkles,
} from "lucide-react";
import { format } from "date-fns";

interface ChatViewProps {
  currentUserId: number;
  initialConversationId?: number | null;
  baseRolePath?: "student" | "instructor";
}

export function ChatView({ currentUserId, initialConversationId, baseRolePath = "student" }: ChatViewProps) {
  const {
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
    fetchEligibleUsers,
    startConversation,
    setTyping,
  } = useChat(initialConversationId);

  const [inputText, setInputText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [liveSearchResults, setLiveSearchResults] = useState<ChatParticipant[]>([]);
  const [isSearchingUsers, setIsSearchingUsers] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalSearch, setModalSearch] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [replyingTo, setReplyingTo] = useState<ChatMessageItem | null>(null);
  const [startingChatUserId, setStartingChatUserId] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messageInputRef = useRef<HTMLInputElement>(null);
  const searchDebounceRef = useRef<NodeJS.Timeout | null>(null);

  // Auto-scroll to bottom of messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Real-time live search across instructors and students in DB when typing letters in the sidebar
  useEffect(() => {
    const query = searchQuery.trim();

    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }

    if (!query) {
      setLiveSearchResults([]);
      setIsSearchingUsers(false);
      return;
    }

    setIsSearchingUsers(true);

    searchDebounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/chat/users?query=${encodeURIComponent(query)}`);
        const data = await res.json();
        if (data.success && Array.isArray(data.users)) {
          setLiveSearchResults(data.users);
        } else {
          setLiveSearchResults([]);
        }
      } catch (err) {
        console.error("Live search error:", err);
      } finally {
        setIsSearchingUsers(false);
      }
    }, 200);

    return () => {
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
      }
    };
  }, [searchQuery]);

  // Filter existing conversations locally
  const filteredConversations = conversations.filter((c) => {
    const name = c.otherParticipant?.name || c.otherParticipant?.username || "";
    return name.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputText.trim() && !selectedFile) return;

    try {
      let fileUrl: string | null = null;
      let fileName: string | null = null;
      let fileSize: number | null = null;
      let messageType: "TEXT" | "IMAGE" | "FILE" = "TEXT";

      if (selectedFile) {
        setUploading(true);
        const uploadRes = await uploadFile(selectedFile);
        fileUrl = uploadRes.fileUrl;
        fileName = uploadRes.fileName;
        fileSize = uploadRes.fileSize;
        messageType = uploadRes.messageType;
        setSelectedFile(null);
        setUploading(false);
      }

      await sendMessage({
        content: inputText.trim() || undefined,
        fileUrl,
        fileName,
        fileSize,
        messageType,
        replyToId: replyingTo?.id,
      });

      setInputText("");
      setReplyingTo(null);
      setTyping(false);
      messageInputRef.current?.focus();
    } catch (err: any) {
      alert(err.message || "فشل إرسال الرسالة");
      setUploading(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputText(e.target.value);
    setTyping(e.target.value.length > 0);
  };

  const handleOpenModal = () => {
    setIsModalOpen(true);
    fetchEligibleUsers("");
  };

  const handleSelectEligibleUser = async (targetUserId: number) => {
    try {
      setStartingChatUserId(targetUserId);
      const convId = await startConversation(targetUserId);
      if (convId) {
        setActiveId(convId);
        setIsModalOpen(false);
        setSearchQuery("");
        setLiveSearchResults([]);
        setTimeout(() => {
          messageInputRef.current?.focus();
        }, 300);
      }
    } catch (err) {
      console.error("Error starting chat:", err);
    } finally {
      setStartingChatUserId(null);
    }
  };

  // Check if other participant in active conversation is typing
  const isOtherTyping = activeConversation?.otherParticipant?.id
    ? isTypingMap[activeConversation.otherParticipant.id]
    : false;

  const isOtherOnline = activeConversation?.otherParticipant?.id
    ? Boolean(onlineStatusMap[activeConversation.otherParticipant.id])
    : false;

  const isQueryActive = searchQuery.trim().length > 0;

  return (
    <div className="flex h-[calc(100vh-80px)] w-full overflow-hidden rounded-2xl border border-border bg-card shadow-sm" dir="rtl">
      {/* Sidebar: Conversations & Live User Search */}
      <div className={`flex w-full flex-col border-l border-border md:w-80 lg:w-96 ${activeId ? "hidden md:flex" : "flex"}`}>
        {/* Sidebar Header */}
        <div className="flex items-center justify-between border-b border-border p-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight">المحادثات</h2>
            <p className="text-[11px] text-muted-foreground">تواصل فوري مع المدربين والطلاب</p>
          </div>
          <button
            onClick={handleOpenModal}
            className="flex items-center gap-1.5 rounded-xl bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-sm transition hover:opacity-90"
            title="محادثة جديدة"
          >
            <Plus className="h-4 w-4" />
            <span>محادثة جديدة</span>
          </button>
        </div>

        {/* Real-time Search Input */}
        <div className="p-3">
          <div className="relative">
            <Search className="absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="اكتب اسم مدرب أو طالب للمراسلة..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-input bg-background py-2 pl-8 pr-9 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute left-2.5 top-2.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          {isQueryActive && (
            <p className="mt-1 text-[10px] text-primary font-medium flex items-center gap-1">
              <Sparkles className="h-3 w-3" />
              <span>بحث حي عن المستخدمين والمدربين في النظام</span>
            </p>
          )}
        </div>

        {/* Conversation Items and Live User Search Results */}
        <div className="flex-1 overflow-y-auto divide-y divide-border/50">
          {/* Section 1: Real-time User Search Results (Instructors / Students found via typing) */}
          {isQueryActive && (
            <div className="bg-primary/5 p-2 border-b border-border">
              <div className="flex items-center justify-between px-2 py-1">
                <span className="text-[11px] font-bold text-primary flex items-center gap-1">
                  <GraduationCap className="h-3.5 w-3.5" />
                  المدربون والطلاب المطابقون للبحث
                </span>
                {isSearchingUsers && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />}
              </div>

              {isSearchingUsers && liveSearchResults.length === 0 ? (
                <div className="py-3 text-center text-xs text-muted-foreground">
                  جاري البحث عن المستخدمين...
                </div>
              ) : liveSearchResults.length === 0 ? (
                <div className="py-2 text-center text-[11px] text-muted-foreground">
                  لم يتم العثور على مستخدمين بهذا الاسم
                </div>
              ) : (
                <div className="mt-1 space-y-1">
                  {liveSearchResults.map((user) => {
                    const isOnline = Boolean(onlineStatusMap[user.id]);
                    const isStarting = startingChatUserId === user.id;

                    return (
                      <div
                        key={user.id}
                        onClick={() => handleSelectEligibleUser(user.id)}
                        className="flex cursor-pointer items-center justify-between rounded-xl bg-card p-2 text-xs shadow-sm border border-border/80 transition hover:border-primary hover:bg-primary/5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="relative flex-shrink-0">
                            {user.profileImageUrl ? (
                              <img
                                src={user.profileImageUrl}
                                alt={user.name || user.username}
                                className="h-8 w-8 rounded-full object-cover"
                              />
                            ) : (
                              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-xs">
                                {(user.name || user.username)[0].toUpperCase()}
                              </div>
                            )}
                            <span
                              className={`absolute bottom-0 left-0 h-2 w-2 rounded-full border border-card ${
                                isOnline ? "bg-emerald-500" : "bg-zinc-400"
                              }`}
                            />
                          </div>

                          <div className="min-w-0 truncate">
                            <p className="font-bold text-foreground truncate">
                              {user.name || user.username}
                            </p>
                            <p className="text-[10px] text-muted-foreground truncate">
                              @{user.username}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                              user.role === "INSTRUCTOR"
                                ? "bg-primary/10 text-primary"
                                : "bg-secondary text-secondary-foreground"
                            }`}
                          >
                            {user.role === "INSTRUCTOR" ? "مدرب" : "طالب"}
                          </span>

                          <button
                            type="button"
                            disabled={isStarting}
                            className="flex items-center gap-1 rounded-lg bg-primary px-2 py-1 text-[11px] font-bold text-primary-foreground shadow-sm hover:opacity-90"
                          >
                            {isStarting ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <MessageSquarePlus className="h-3 w-3" />
                            )}
                            <span>مراسلة</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Section 2: Previous Conversations */}
          {loadingConversations ? (
            <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : filteredConversations.length === 0 && !isQueryActive ? (
            <div className="flex h-40 flex-col items-center justify-center p-4 text-center text-sm text-muted-foreground">
              <p>لا توجد محادثات سابقة</p>
              <button
                onClick={handleOpenModal}
                className="mt-2 text-xs font-medium text-primary hover:underline"
              >
                بدء محادثة جديدة
              </button>
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const other = conv.otherParticipant;
              const isSelected = conv.id === activeId;
              const isOnline = other ? Boolean(onlineStatusMap[other.id]) : false;

              return (
                <div
                  key={conv.id}
                  onClick={() => setActiveId(conv.id)}
                  className={`flex cursor-pointer items-center gap-3 p-3.5 transition-colors hover:bg-muted/50 ${
                    isSelected ? "bg-muted" : ""
                  }`}
                >
                  {/* User Avatar with status dot */}
                  <div className="relative flex-shrink-0">
                    {other?.profileImageUrl ? (
                      <img
                        src={other.profileImageUrl}
                        alt={other.name || other.username}
                        className="h-12 w-12 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary font-bold">
                        {(other?.name || other?.username || "U")[0].toUpperCase()}
                      </div>
                    )}
                    <span
                      className={`absolute bottom-0 left-0 h-3.5 w-3.5 rounded-full border-2 border-card ${
                        isOnline ? "bg-emerald-500" : "bg-zinc-400"
                      }`}
                    />
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 truncate">
                        <h4 className="truncate text-sm font-semibold text-foreground">
                          {other?.name || other?.username || "مستخدم"}
                        </h4>
                        {other?.role && (
                          <span className="rounded bg-muted px-1.5 py-0.2 text-[10px] text-muted-foreground">
                            {other.role === "INSTRUCTOR" ? "مدرب" : "طالب"}
                          </span>
                        )}
                      </div>
                      {conv.lastMessage && (
                        <span className="text-[11px] text-muted-foreground">
                          {format(new Date(conv.lastMessage.createdAt), "HH:mm")}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between mt-1">
                      <p className="truncate text-xs text-muted-foreground">
                        {conv.lastMessage ? (
                          conv.lastMessage.messageType === "IMAGE" ? (
                            <span className="flex items-center gap-1">
                              <ImageIcon className="h-3 w-3" /> صورة
                            </span>
                          ) : conv.lastMessage.messageType === "FILE" ? (
                            <span className="flex items-center gap-1">
                              <FileText className="h-3 w-3" /> {conv.lastMessage.fileName || "ملف"}
                            </span>
                          ) : (
                            conv.lastMessage.content
                          )
                        ) : (
                          "لا توجد رسائل بعد"
                        )}
                      </p>

                      {conv.unreadCount > 0 && (
                        <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Main Chat Thread Area */}
      <div className={`flex flex-1 flex-col ${!activeId ? "hidden md:flex" : "flex"}`}>
        {activeConversation ? (
          <>
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border px-4 py-3 bg-card">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setActiveId(null)}
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted md:hidden"
                >
                  <ArrowRight className="h-5 w-5" />
                </button>

                <div className="relative">
                  {activeConversation.otherParticipant?.profileImageUrl ? (
                    <img
                      src={activeConversation.otherParticipant.profileImageUrl}
                      alt={activeConversation.otherParticipant.name || ""}
                      className="h-10 w-10 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary font-bold">
                      {(activeConversation.otherParticipant?.name || "U")[0].toUpperCase()}
                    </div>
                  )}
                  <span
                    className={`absolute bottom-0 left-0 h-3 w-3 rounded-full border-2 border-card ${
                      isOtherOnline ? "bg-emerald-500" : "bg-zinc-400"
                    }`}
                  />
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-foreground">
                      {activeConversation.otherParticipant?.name || activeConversation.otherParticipant?.username}
                    </h3>
                    {activeConversation.otherParticipant?.role && (
                      <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                        {activeConversation.otherParticipant.role === "INSTRUCTOR" ? "مدرب" : "طالب"}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                    <span>{isOtherOnline ? "متصل الآن" : "غير متصل"}</span>
                    {activeConversation.courseTitle && (
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium">
                        {activeConversation.courseTitle}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Messages Feed */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-muted/20">
              {loadingMessages ? (
                <div className="flex h-full items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center text-sm text-muted-foreground">
                  <p>ابدأ المحادثة الآن بإرسال أول رسالة 👋</p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isMe = msg.senderId === currentUserId;

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMe ? "items-start" : "items-end"}`}
                    >
                      <div
                        className={`group relative max-w-[78%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                          isMe
                            ? "bg-primary text-primary-foreground rounded-br-none"
                            : "bg-card text-foreground border border-border rounded-bl-none"
                        }`}
                      >
                        {/* Reply Preview inside bubble */}
                        {msg.replyTo && (
                          <div className={`mb-2 rounded-lg p-2 text-xs border-r-2 ${
                            isMe ? "bg-primary-foreground/10 border-primary-foreground" : "bg-muted border-primary"
                          }`}>
                            <p className="font-semibold">{msg.replyTo.senderId === currentUserId ? "أنت" : "المستلم"}</p>
                            <p className="truncate opacity-80">{msg.replyTo.content || msg.replyTo.fileName}</p>
                          </div>
                        )}

                        {/* Image message */}
                        {msg.messageType === "IMAGE" && msg.fileUrl && (
                          <div className="mb-2 overflow-hidden rounded-xl">
                            <img
                              src={msg.fileUrl}
                              alt="مرفق صورة"
                              className="max-h-72 w-full object-cover cursor-pointer hover:opacity-95"
                              onClick={() => window.open(msg.fileUrl!, "_blank")}
                            />
                          </div>
                        )}

                        {/* File message */}
                        {msg.messageType === "FILE" && msg.fileUrl && (
                          <a
                            href={msg.fileUrl}
                            download={msg.fileName || "file"}
                            target="_blank"
                            rel="noreferrer"
                            className={`mb-2 flex items-center gap-3 rounded-xl p-2.5 transition ${
                              isMe ? "bg-primary-foreground/15 hover:bg-primary-foreground/25" : "bg-muted hover:bg-muted/80"
                            }`}
                          >
                            <FileText className="h-6 w-6 flex-shrink-0" />
                            <div className="flex-1 min-w-0">
                              <p className="truncate font-medium text-xs">{msg.fileName || "ملف مرفق"}</p>
                              {msg.fileSize && (
                                <p className="text-[10px] opacity-75">
                                  {(msg.fileSize / 1024).toFixed(0)} كيلوبايت
                                </p>
                              )}
                            </div>
                            <Download className="h-4 w-4" />
                          </a>
                        )}

                        {/* Text message */}
                        {msg.content && <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>}

                        {/* Timestamp & Status Icon */}
                        <div className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                          isMe ? "text-primary-foreground/80" : "text-muted-foreground"
                        }`}>
                          <span>{format(new Date(msg.createdAt), "HH:mm")}</span>
                          {isMe && (
                            <span>
                              {msg.status === "READ" ? (
                                <CheckCheck className="h-3.5 w-3.5 text-blue-300" />
                              ) : msg.status === "DELIVERED" ? (
                                <CheckCheck className="h-3.5 w-3.5 opacity-80" />
                              ) : (
                                <Check className="h-3.5 w-3.5 opacity-80" />
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              {/* Typing indicator */}
              {isOtherTyping && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <div className="flex gap-1">
                    <span className="h-2 w-2 rounded-full bg-primary animate-bounce [animation-delay:-0.3s]" />
                    <span className="h-2 w-2 rounded-full bg-primary animate-bounce [animation-delay:-0.15s]" />
                    <span className="h-2 w-2 rounded-full bg-primary animate-bounce" />
                  </div>
                  <span>يكتب الآن...</span>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Reply Preview Bar */}
            {replyingTo && (
              <div className="flex items-center justify-between border-t border-border bg-muted/40 px-4 py-2 text-xs">
                <div className="flex items-center gap-2 truncate">
                  <span className="font-semibold text-primary">الرد على:</span>
                  <span className="truncate text-muted-foreground">{replyingTo.content || replyingTo.fileName}</span>
                </div>
                <button onClick={() => setReplyingTo(null)} className="text-muted-foreground hover:text-foreground">
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Selected File Preview Bar */}
            {selectedFile && (
              <div className="flex items-center justify-between border-t border-border bg-muted/30 px-4 py-2 text-xs">
                <div className="flex items-center gap-2">
                  <Paperclip className="h-4 w-4 text-primary" />
                  <span className="font-medium text-foreground">{selectedFile.name}</span>
                  <span className="text-muted-foreground">({(selectedFile.size / 1024).toFixed(0)} KB)</span>
                </div>
                <button onClick={() => setSelectedFile(null)} className="text-muted-foreground hover:text-foreground">
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Input Bar */}
            <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-border p-3 bg-card">
              <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.[0]) setSelectedFile(e.target.files[0]);
                }}
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-xl p-2.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                title="إرفاق ملف أو صورة"
              >
                <Paperclip className="h-5 w-5" />
              </button>

              <input
                ref={messageInputRef}
                type="text"
                placeholder="اكتب رسالتك هنا..."
                value={inputText}
                onChange={handleInputChange}
                className="flex-1 rounded-xl border border-input bg-background px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
              />

              <button
                type="submit"
                disabled={(!inputText.trim() && !selectedFile) || uploading}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
              >
                {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5 rotate-180" />}
              </button>
            </form>
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center p-8 text-center text-muted-foreground">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
              <UserIcon className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-foreground">ابحث عن مدرب أو طالب للمراسلة</h3>
            <p className="mt-1 text-sm text-muted-foreground max-w-sm">
              اكتب اسم المدرب أو الطالب في شريط البحث بالأعلى لتظهر نتيجته فوراً ومراسلته مباشرة.
            </p>
            <button
              onClick={handleOpenModal}
              className="mt-4 flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              <Plus className="h-4 w-4" />
              تصفح المدربين والطلاب
            </button>
          </div>
        )}
      </div>

      {/* New Conversation Modal with Instant Real Search */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="flex max-h-[85vh] w-full max-w-md flex-col rounded-2xl border border-border bg-card p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h3 className="text-base font-bold">بدء محادثة جديدة</h3>
                <p className="text-[11px] text-muted-foreground">اكتب اسم أو يوزرنيم المدرب أو الطالب</p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="my-3">
              <div className="relative">
                <Search className="absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="اكتب حرف أو اسم المدرب/الطالب..."
                  value={modalSearch}
                  autoFocus
                  onChange={(e) => {
                    const val = e.target.value;
                    setModalSearch(val);
                    fetchEligibleUsers(val);
                  }}
                  className="w-full rounded-xl border border-input bg-background py-2.5 pl-3 pr-9 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-border/50 max-h-80">
              {eligibleUsers.length === 0 ? (
                <div className="py-8 text-center text-xs text-muted-foreground">
                  لا توجد نتائج مطابقة
                </div>
              ) : (
                eligibleUsers.map((user) => {
                  const isOnline = Boolean(onlineStatusMap[user.id]);
                  const isStarting = startingChatUserId === user.id;

                  return (
                    <div
                      key={user.id}
                      onClick={() => handleSelectEligibleUser(user.id)}
                      className="flex cursor-pointer items-center justify-between p-3 transition hover:bg-muted/50 rounded-xl"
                    >
                      <div className="flex items-center gap-3">
                        <div className="relative">
                          {user.profileImageUrl ? (
                            <img
                              src={user.profileImageUrl}
                              alt={user.name || user.username}
                              className="h-10 w-10 rounded-full object-cover"
                            />
                          ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary font-bold">
                              {(user.name || user.username)[0].toUpperCase()}
                            </div>
                          )}
                          <span
                            className={`absolute bottom-0 left-0 h-2.5 w-2.5 rounded-full border border-card ${
                              isOnline ? "bg-emerald-500" : "bg-zinc-400"
                            }`}
                          />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-foreground">{user.name || user.username}</p>
                          <p className="text-[11px] text-muted-foreground">@{user.username}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            user.role === "INSTRUCTOR"
                              ? "bg-primary/10 text-primary"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {user.role === "INSTRUCTOR" ? "مدرب" : "طالب"}
                        </span>

                        <button
                          type="button"
                          disabled={isStarting}
                          className="flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-bold text-primary-foreground hover:opacity-90"
                        >
                          {isStarting ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <MessageSquarePlus className="h-3 w-3" />
                          )}
                          <span>مراسلة</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

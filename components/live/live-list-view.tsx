"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Video,
  Radio,
  Users,
  Lock,
  Globe,
  BookOpen,
  Plus,
  Loader2,
  Clock,
  CheckCircle,
  AlertCircle,
  XCircle,
} from "lucide-react";
import { CreateLiveModal } from "./create-live-modal";

interface LiveSessionItem {
  id: number;
  roomCode: string;
  title: string;
  description: string | null;
  type: "PUBLIC" | "PRIVATE";
  status: "SCHEDULED" | "LIVE" | "ENDED";
  startedAt: string | null;
  instructor: {
    id: number;
    name: string | null;
    username: string;
    profileImageUrl: string | null;
  };
  course: {
    id: number;
    title: string;
    code: string | null;
  } | null;
  viewerCount: number;
  activeSpeakersCount: number;
  maxParticipants: number;
  isOwner: boolean;
  joinPermission: "GRANTED" | "PENDING" | "REJECTED" | "REQUIRES_REQUEST";
  joinRequestId: number | null;
  joinRequestStatus: "PENDING" | "ACCEPTED" | "REJECTED" | null;
}

interface LiveListViewProps {
  currentUserId: number;
  currentUserRole: "STUDENT" | "INSTRUCTOR" | "ADMIN" | "INSTITUTION";
  basePath?: string;
}

export function LiveListView({ currentUserId, currentUserRole, basePath = "/student/live" }: LiveListViewProps) {
  const router = useRouter();
  const [sessions, setSessions] = useState<LiveSessionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [requestingSessionId, setRequestingSessionId] = useState<number | null>(null);

  const fetchSessions = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/live");
      const data = await res.json();
      if (data.success && Array.isArray(data.sessions)) {
        setSessions(data.sessions);
      }
    } catch (err) {
      console.error("Error fetching live sessions:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions();
    const interval = setInterval(fetchSessions, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleRequestJoin = async (sessionId: number) => {
    try {
      setRequestingSessionId(sessionId);
      const res = await fetch(`/api/live/${sessionId}/join-request`, {
        method: "POST",
      });
      const data = await res.json();
      if (data.success) {
        setSessions((prev) =>
          prev.map((s) =>
            s.id === sessionId
              ? { ...s, joinPermission: "PENDING", joinRequestStatus: "PENDING" }
              : s
          )
        );
      }
    } catch (err) {
      console.error("Error requesting join:", err);
    } finally {
      setRequestingSessionId(null);
    }
  };

  const handleEnterSession = (sessionId: number) => {
    const targetPath = currentUserRole === "INSTRUCTOR" ? `/instructor/live/${sessionId}` : `/student/live/${sessionId}`;
    router.push(targetPath);
  };

  const isInstructor = currentUserRole === "INSTRUCTOR" || currentUserRole === "ADMIN";

  return (
    <div className="w-full space-y-6" dir="rtl">
      {/* Top Banner & Header */}
      <div className="flex flex-col gap-4 rounded-3xl bg-gradient-to-l from-primary/10 via-primary/5 to-transparent p-6 border border-border/80 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2 text-primary font-bold text-sm">
            <Radio className="h-4 w-4 animate-pulse" />
            <span>محاضرات ولقاءات البث المباشر</span>
          </div>
          <h1 className="mt-1 text-2xl font-black text-foreground md:text-3xl">
            البثوث المباشرة المتاحة
          </h1>
          <p className="mt-1 text-xs text-muted-foreground md:text-sm">
            انضم إلى جلسات البث الحي التفاعلية مع المدربين والزملاء، وشارك صوتياً أو اطرح أسئلتك مباشرة.
          </p>
        </div>

        {isInstructor && (
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="flex items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-md transition hover:opacity-90"
          >
            <Plus className="h-5 w-5" />
            <span>بدء بث مباشر جديد</span>
          </button>
        )}
      </div>

      {/* Sessions Grid */}
      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : sessions.length === 0 ? (
        <div className="flex h-72 flex-col items-center justify-center rounded-3xl border border-dashed border-border p-8 text-center bg-card/50">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <Video className="h-8 w-8" />
          </div>
          <h3 className="mt-4 text-base font-bold text-foreground">لا توجد بثوث مباشرة نشطة حالياً</h3>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            عندما يبدأ أحد المدربين محاضرة تفاعلية أو بثاً مباشراً، ستظهر هنا فوراً.
          </p>
          {isInstructor && (
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="mt-4 flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
            >
              <Plus className="h-4 w-4" />
              ابدأ بثاً للمتدربين الآن
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {sessions.map((session) => {
            const isLive = session.status === "LIVE";
            const isPrivate = session.type === "PRIVATE";
            const canEnter = session.isOwner || session.joinPermission === "GRANTED";

            return (
              <div
                key={session.id}
                className="group flex flex-col justify-between overflow-hidden rounded-3xl border border-border bg-card shadow-sm transition hover:border-primary/50 hover:shadow-md"
              >
                <div>
                  {/* Card Cover / Badges */}
                  <div className="relative aspect-video w-full bg-gradient-to-br from-zinc-900 to-zinc-950 p-4 text-white flex flex-col justify-between overflow-hidden">
                    {/* Live & Type Badges */}
                    <div className="flex items-center justify-between z-10">
                      {isLive ? (
                        <span className="flex items-center gap-1.5 rounded-full bg-rose-600/90 px-3 py-1 text-xs font-bold text-white shadow backdrop-blur-sm">
                          <span className="h-2 w-2 rounded-full bg-white animate-ping" />
                          مباشر الآن
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 rounded-full bg-zinc-700/80 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
                          <Clock className="h-3.5 w-3.5" /> مجدول
                        </span>
                      )}

                      <span
                        className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium backdrop-blur-sm ${
                          isPrivate
                            ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                            : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                        }`}
                      >
                        {isPrivate ? <Lock className="h-3 w-3" /> : <Globe className="h-3 w-3" />}
                        {isPrivate ? "بث خاص" : "بث عام"}
                      </span>
                    </div>

                    {/* Central Icon */}
                    <div className="flex items-center justify-center my-auto">
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 backdrop-blur-md text-white group-hover:scale-110 transition-transform">
                        <Video className="h-7 w-7" />
                      </div>
                    </div>

                    {/* Bottom Metadata inside cover */}
                    <div className="flex items-center justify-between text-xs text-zinc-300 z-10">
                      <span className="flex items-center gap-1 font-medium">
                        <Users className="h-3.5 w-3.5 text-zinc-400" />
                        {session.viewerCount} مشاهد
                      </span>

                      <span className="text-[11px] bg-white/10 px-2 py-0.5 rounded-md">
                        المتحدثون: {session.activeSpeakersCount}/{session.maxParticipants}
                      </span>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-5 space-y-3">
                    {/* Course relation */}
                    {session.course && (
                      <div className="flex items-center gap-1.5 text-xs text-primary font-semibold">
                        <BookOpen className="h-3.5 w-3.5" />
                        <span className="truncate">{session.course.title}</span>
                      </div>
                    )}

                    <h3 className="line-clamp-2 text-base font-bold text-foreground group-hover:text-primary transition-colors">
                      {session.title}
                    </h3>

                    {session.description && (
                      <p className="line-clamp-2 text-xs text-muted-foreground leading-relaxed">
                        {session.description}
                      </p>
                    )}

                    {/* Instructor Info */}
                    <div className="flex items-center gap-3 pt-2 border-t border-border/60">
                      {session.instructor.profileImageUrl ? (
                        <img
                          src={session.instructor.profileImageUrl}
                          alt={session.instructor.name || session.instructor.username}
                          className="h-9 w-9 rounded-full object-cover"
                        />
                      ) : (
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-xs">
                          {(session.instructor.name || session.instructor.username || "T")[0].toUpperCase()}
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-foreground">
                          {session.instructor.name || session.instructor.username}
                        </p>
                        <p className="text-[11px] text-muted-foreground">مقدم البث المباشر</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer Action Button */}
                <div className="border-t border-border p-4 bg-muted/20">
                  {canEnter ? (
                    <button
                      onClick={() => handleEnterSession(session.id)}
                      className="w-full flex items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-xs font-bold text-primary-foreground shadow transition hover:opacity-90"
                    >
                      <Video className="h-4 w-4" />
                      <span>{session.isOwner ? "الدخول لإدارة البث" : "الانضمام للبث الآن"}</span>
                    </button>
                  ) : session.joinPermission === "PENDING" ? (
                    <div className="flex items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 py-2.5 text-xs font-bold text-amber-700 dark:text-amber-400">
                      <Clock className="h-4 w-4 animate-spin" />
                      <span>طلبك قيد الانتظار لموافقة المدرب</span>
                    </div>
                  ) : session.joinPermission === "REJECTED" ? (
                    <div className="flex items-center justify-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 py-2.5 text-xs font-bold text-destructive">
                      <XCircle className="h-4 w-4" />
                      <span>تم رفض طلب الانضمام لهذا البث</span>
                    </div>
                  ) : (
                    <button
                      onClick={() => handleRequestJoin(session.id)}
                      disabled={requestingSessionId === session.id}
                      className="w-full flex items-center justify-center gap-2 rounded-xl border border-primary bg-primary/10 py-2.5 text-xs font-bold text-primary transition hover:bg-primary hover:text-primary-foreground disabled:opacity-50"
                    >
                      {requestingSessionId === session.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Lock className="h-4 w-4" />
                      )}
                      <span>طلب الانضمام للبث الخاص</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Instructor Create Modal */}
      <CreateLiveModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreated={(sessionId) => {
          setIsCreateModalOpen(false);
          router.push(`/instructor/live/${sessionId}`);
        }}
      />
    </div>
  );
}

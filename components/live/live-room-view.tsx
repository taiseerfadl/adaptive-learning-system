"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useLiveSession } from "@/hooks/use-live-session";
import {
  Mic,
  MicOff,
  Video as VideoIcon,
  VideoOff,
  Monitor,
  PhoneOff,
  Hand,
  Users,
  HelpCircle,
  Lock,
  MessageSquare,
  Shield,
  Eye,
  Check,
  X,
  VolumeX,
  Send,
  Loader2,
  Sparkles,
  ArrowRight,
  Maximize2,
} from "lucide-react";
import { Track, RemoteParticipant, RemoteTrackPublication } from "livekit-client";

interface LiveRoomViewProps {
  sessionId: number;
  currentUserId: number;
  currentUserRole: "STUDENT" | "INSTRUCTOR" | "ADMIN" | "INSTITUTION";
  baseRolePath?: "student" | "instructor";
}

export function LiveRoomView({
  sessionId,
  currentUserId,
  currentUserRole,
  baseRolePath = "student",
}: LiveRoomViewProps) {
  const router = useRouter();
  const {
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
  } = useLiveSession(sessionId, currentUserId);

  const [activeTab, setActiveTab] = useState<"participants" | "qna" | "requests">("qna");
  const [questionInput, setQuestionInput] = useState("");
  const [isHandRaised, setIsHandRaised] = useState(false);

  // Video element refs
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const instructorVideoRef = useRef<HTMLVideoElement>(null);
  const [remoteSpeakers, setRemoteSpeakers] = useState<Array<{ participant: RemoteParticipant; videoTrack?: Track; audioTrack?: Track }>>([]);

  const isInstructor = session?.isOwner || currentUserRole === "INSTRUCTOR" || currentUserRole === "ADMIN";
  const canPublish = localParticipantRole === "HOST" || localParticipantRole === "SPEAKER";

  // Attach local video track
  useEffect(() => {
    if (liveKitRoom && canPublish && localVideoRef.current) {
      const localTrack = Array.from(liveKitRoom.localParticipant.videoTrackPublications.values())[0]?.track;
      if (localTrack) {
        localTrack.attach(localVideoRef.current);
      }
    }
  }, [liveKitRoom, canPublish, isCameraOn, isScreenSharing]);

  // Handle remote participant tracks from LiveKit SFU
  useEffect(() => {
    if (!liveKitRoom) return;

    const updateRemoteTracks = () => {
      const list: Array<{ participant: RemoteParticipant; videoTrack?: Track; audioTrack?: Track }> = [];

      liveKitRoom.remoteParticipants.forEach((p) => {
        let videoTrack: Track | undefined;
        let audioTrack: Track | undefined;

        p.videoTrackPublications.forEach((pub: RemoteTrackPublication) => {
          if (pub.track && !pub.isMuted) videoTrack = pub.track;
        });

        p.audioTrackPublications.forEach((pub: RemoteTrackPublication) => {
          if (pub.track && !pub.isMuted) audioTrack = pub.track;
        });

        list.push({ participant: p, videoTrack, audioTrack });
      });

      setRemoteSpeakers(list);
    };

    liveKitRoom.on("trackSubscribed", updateRemoteTracks);
    liveKitRoom.on("trackUnsubscribed", updateRemoteTracks);
    liveKitRoom.on("participantConnected", updateRemoteTracks);
    liveKitRoom.on("participantDisconnected", updateRemoteTracks);

    updateRemoteTracks();

    return () => {
      liveKitRoom.off("trackSubscribed", updateRemoteTracks);
      liveKitRoom.off("trackUnsubscribed", updateRemoteTracks);
      liveKitRoom.off("participantConnected", updateRemoteTracks);
      liveKitRoom.off("participantDisconnected", updateRemoteTracks);
    };
  }, [liveKitRoom]);

  const handleRaiseHand = () => {
    requestToSpeak();
    setIsHandRaised(true);
    setTimeout(() => setIsHandRaised(false), 5000);
  };

  const handleSendQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionInput.trim()) return;
    sendQuestion(questionInput.trim());
    setQuestionInput("");
  };

  const handleLeaveSession = () => {
    router.push(`/${baseRolePath}/live`);
  };

  if (loading) {
    return (
      <div className="flex h-[80vh] w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="flex h-[80vh] flex-col items-center justify-center p-6 text-center" dir="rtl">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
          <X className="h-8 w-8" />
        </div>
        <h2 className="mt-4 text-xl font-bold">{error || "البث المباشر غير متوفر"}</h2>
        <button
          onClick={handleLeaveSession}
          className="mt-4 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground"
        >
          العودة لقائمة البثوث
        </button>
      </div>
    );
  }

  // If private stream and access pending or required
  if (session.type === "PRIVATE" && !session.isOwner && session.joinPermission !== "GRANTED") {
    return (
      <div className="flex h-[80vh] flex-col items-center justify-center p-6 text-center" dir="rtl">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-500">
          <Lock className="h-8 w-8" />
        </div>
        <h2 className="mt-4 text-xl font-bold">بث مباشر خاص بالموافقة</h2>
        <p className="mt-2 max-w-md text-sm text-muted-foreground">
          هذا البث خاص ويتطلب إرسال طلب انضمام إلى المدرب للموافقة على حضورك.
        </p>

        {session.joinPermission === "PENDING" ? (
          <div className="mt-6 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-5 py-2.5 text-xs font-bold text-amber-600">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>طلبك قيد المراجعة لدى المدرب... سيتم إشعارك فور القبول</span>
          </div>
        ) : session.joinPermission === "REJECTED" ? (
          <div className="mt-6 rounded-xl border border-destructive/30 bg-destructive/10 px-5 py-2.5 text-xs font-bold text-destructive">
            عذراً، تم رفض طلب انضمامك لهذا البث من قبل المدرب.
          </div>
        ) : (
          <button
            onClick={requestJoinPrivate}
            className="mt-6 rounded-xl bg-primary px-6 py-3 text-xs font-bold text-primary-foreground shadow hover:opacity-90"
          >
            إرسال طلب انضمام الآن
          </button>
        )}

        <button
          onClick={handleLeaveSession}
          className="mt-4 text-xs font-medium text-muted-foreground hover:underline"
        >
          العودة لقائمة البثوث المتاحة
        </button>
      </div>
    );
  }

  // Active student speakers list (excluding instructor)
  const activeStudentSpeakers = session.speakers?.filter((s) => s.role === "SPEAKER") || [];
  const totalSpeakersCount = 1 + activeStudentSpeakers.length; // 1 host + active students (strictly <= 4)

  return (
    <div className="flex h-[calc(100vh-80px)] w-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm" dir="rtl">
      {/* Top Session Bar */}
      <div className="flex items-center justify-between border-b border-border bg-card px-4 py-2.5">
        <div className="flex items-center gap-3">
          <button
            onClick={handleLeaveSession}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
            title="العودة"
          >
            <ArrowRight className="h-5 w-5" />
          </button>

          <div>
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
                مباشر
              </span>
              <h2 className="text-sm font-bold text-foreground truncate max-w-md">
                {session.title}
              </h2>
            </div>
            {session.course && (
              <p className="text-[11px] text-muted-foreground">{session.course.title}</p>
            )}
          </div>
        </div>

        {/* Viewers & Speakers Status */}
        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-foreground">
            <Users className="h-4 w-4 text-muted-foreground" />
            <span>{viewerCount} مشاهد</span>
          </div>

          <div className="hidden items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1 text-[11px] font-medium sm:flex">
            <span>المتحدثون: {totalSpeakersCount}/4</span>
          </div>
        </div>
      </div>

      {/* Main Workspace: Video on Right/Center, Tools on Left (RTL) */}
      <div className="flex flex-1 flex-col overflow-hidden lg:flex-row">
        {/* Video Area */}
        <div className="relative flex flex-1 flex-col justify-between bg-zinc-950 p-3 overflow-hidden">
          {/* Featured Question Spotlight Banner */}
          {featuredQuestion && (
            <div className="absolute top-4 inset-x-4 z-20 mx-auto max-w-2xl animate-in fade-in slide-in-from-top-4">
              <div className="rounded-2xl border border-amber-500/40 bg-zinc-900/95 p-4 shadow-2xl backdrop-blur-md">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400">
                      <HelpCircle className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                          سؤال معروض للنقاش
                        </span>
                        <span className="text-xs text-zinc-400">
                          من: {featuredQuestion.student.name || featuredQuestion.student.username}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-white leading-relaxed">
                        {featuredQuestion.question}
                      </p>
                    </div>
                  </div>

                  {isInstructor && (
                    <button
                      onClick={() => spotlightQuestion(featuredQuestion.id, "ANSWERED")}
                      className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-white/20"
                    >
                      إخفاء السؤال
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Videos Grid Area */}
          <div className="flex-1 flex items-center justify-center overflow-hidden">
            <div className={`grid w-full h-full gap-3 p-1 ${
              totalSpeakersCount === 1 ? "grid-cols-1" :
              totalSpeakersCount === 2 ? "grid-cols-1 md:grid-cols-2" :
              "grid-cols-2"
            }`}>
              {/* Host / Instructor Video Area */}
              <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl bg-zinc-900 border border-zinc-800">
                {isInstructor ? (
                  <video
                    ref={localVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className="h-full w-full object-cover"
                  />
                ) : (
                  // Remote instructor video
                  <div className="flex h-full w-full items-center justify-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/20 text-primary font-bold text-2xl">
                        {(session.instructor.name || session.instructor.username || "T")[0].toUpperCase()}
                      </div>
                      <p className="text-sm font-semibold text-white">
                        {session.instructor.name || session.instructor.username} (المدرب)
                      </p>
                      <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs text-emerald-400">
                        البث المباشر نشط
                      </span>
                    </div>
                  </div>
                )}

                {/* Host Name Overlay */}
                <div className="absolute bottom-3 right-3 flex items-center gap-2 rounded-lg bg-black/60 px-2.5 py-1 text-xs text-white backdrop-blur-sm">
                  <Shield className="h-3 w-3 text-primary" />
                  <span>{session.instructor.name || session.instructor.username} (المدرب)</span>
                </div>
              </div>

              {/* Student Speakers (strictly max 3 students) */}
              {activeStudentSpeakers.map((speaker, index) => {
                const isMe = speaker.userId === currentUserId;

                return (
                  <div
                    key={speaker.id}
                    className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl bg-zinc-900 border border-zinc-800"
                  >
                    {isMe ? (
                      <video
                        ref={localVideoRef}
                        autoPlay
                        muted
                        playsInline
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-2">
                        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-zinc-800 text-white font-bold">
                          {(speaker.user.name || speaker.user.username)[0].toUpperCase()}
                        </div>
                        <p className="text-xs font-medium text-zinc-300">
                          {speaker.user.name || speaker.user.username}
                        </p>
                      </div>
                    )}

                    {/* Speaker Name Overlay & Instructor Controls */}
                    <div className="absolute bottom-3 right-3 flex items-center justify-between w-[calc(100%-24px)]">
                      <span className="rounded-lg bg-black/60 px-2.5 py-1 text-[11px] text-white backdrop-blur-sm">
                        {speaker.user.name || speaker.user.username} (مشارك {index + 1})
                      </span>

                      {isInstructor && (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => controlParticipantMedia(speaker.userId, { isMuted: !speaker.isMuted })}
                            className="rounded-lg bg-black/60 p-1.5 text-white hover:bg-black/90"
                            title={speaker.isMuted ? "إلغاء كتم الصوت" : "كتم الصوت"}
                          >
                            <VolumeX className="h-3.5 w-3.5 text-amber-400" />
                          </button>
                          <button
                            onClick={() => setStudentSpeakerRole(speaker.userId, "VIEWER")}
                            className="rounded-lg bg-black/60 p-1.5 text-destructive hover:bg-black/90"
                            title="إعادة لوضع المشاهدة فقط"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Controls Bar */}
          <div className="mt-3 flex items-center justify-between rounded-2xl bg-zinc-900/90 px-4 py-3 backdrop-blur-md border border-zinc-800">
            {/* Left Controls: Media Mute/Camera/Screen (Host & Speakers) */}
            <div className="flex items-center gap-2">
              {canPublish ? (
                <>
                  <button
                    onClick={toggleMic}
                    className={`flex h-10 w-10 items-center justify-center rounded-xl transition ${
                      isMicOn ? "bg-zinc-800 text-white hover:bg-zinc-700" : "bg-destructive text-white"
                    }`}
                    title={isMicOn ? "إيقاف الميكروفون" : "تشغيل الميكروفون"}
                  >
                    {isMicOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                  </button>

                  <button
                    onClick={toggleCamera}
                    className={`flex h-10 w-10 items-center justify-center rounded-xl transition ${
                      isCameraOn ? "bg-zinc-800 text-white hover:bg-zinc-700" : "bg-destructive text-white"
                    }`}
                    title={isCameraOn ? "إيقاف الكاميرا" : "تشغيل الكاميرا"}
                  >
                    {isCameraOn ? <VideoIcon className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
                  </button>

                  <button
                    onClick={toggleScreenShare}
                    className={`flex h-10 w-10 items-center justify-center rounded-xl transition ${
                      isScreenSharing ? "bg-primary text-primary-foreground" : "bg-zinc-800 text-white hover:bg-zinc-700"
                    }`}
                    title="مشاركة الشاشة"
                  >
                    <Monitor className="h-4 w-4" />
                  </button>

                  {/* Student speaker leaving back to viewer */}
                  {!isInstructor && (
                    <button
                      onClick={leaveSpeechMode}
                      className="rounded-xl bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-700"
                    >
                      العودة لوضع المشاهدة
                    </button>
                  )}
                </>
              ) : (
                /* Student Viewer: Raise Hand Button */
                <button
                  onClick={handleRaiseHand}
                  disabled={isHandRaised || activeStudentSpeakers.length >= 3}
                  className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition shadow ${
                    isHandRaised
                      ? "bg-amber-500 text-white"
                      : activeStudentSpeakers.length >= 3
                      ? "bg-zinc-800 text-zinc-500 cursor-not-allowed"
                      : "bg-primary text-primary-foreground hover:opacity-90"
                  }`}
                  title={activeStudentSpeakers.length >= 3 ? "الحد الأقصى للمشاركين مكتمل (3 طلاب)" : "طلب المشاركة بالصوت والصورة"}
                >
                  <Hand className="h-4 w-4" />
                  <span>
                    {isHandRaised
                      ? "تم إرسال طلب المشاركة"
                      : activeStudentSpeakers.length >= 3
                      ? "المشاركون مكتملون (3/3)"
                      : "طلب المشاركة بالصوت"}
                  </span>
                </button>
              )}
            </div>

            {/* Right Controls: Leave or End Broadcast */}
            <div className="flex items-center gap-3">
              {isInstructor ? (
                <button
                  onClick={endBroadcast}
                  className="flex items-center gap-2 rounded-xl bg-destructive px-4 py-2.5 text-xs font-bold text-white shadow transition hover:opacity-90"
                >
                  <PhoneOff className="h-4 w-4" />
                  <span>إنهاء البث للجميع</span>
                </button>
              ) : (
                <button
                  onClick={handleLeaveSession}
                  className="flex items-center gap-2 rounded-xl bg-zinc-800 px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-700"
                >
                  <PhoneOff className="h-4 w-4" />
                  <span>مغادرة البث</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Side Panel: Q&A, Participants, Join Requests */}
        <div className="flex w-full flex-col border-r border-border bg-card lg:w-80 xl:w-96">
          {/* Tabs header */}
          <div className="flex border-b border-border bg-muted/40 p-2 gap-1">
            <button
              onClick={() => setActiveTab("qna")}
              className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
                activeTab === "qna" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:bg-muted"
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span>الأسئلة</span>
              {allQuestions.filter((q) => q.status === "NEW").length > 0 && (
                <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-primary px-1 text-[10px] text-primary-foreground font-bold">
                  {allQuestions.filter((q) => q.status === "NEW").length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab("participants")}
              className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
                activeTab === "participants" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:bg-muted"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>المشاركون</span>
              {raisedHands.length > 0 && (
                <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] text-white font-bold">
                  {raisedHands.length}
                </span>
              )}
            </button>

            {isInstructor && session.type === "PRIVATE" && (
              <button
                onClick={() => setActiveTab("requests")}
                className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
                  activeTab === "requests" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:bg-muted"
                }`}
              >
                <Lock className="h-3.5 w-3.5" />
                <span>الطلبات</span>
                {joinRequests.filter((r) => r.status === "PENDING").length > 0 && (
                  <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] text-white font-bold">
                    {joinRequests.filter((r) => r.status === "PENDING").length}
                  </span>
                )}
              </button>
            )}
          </div>

          {/* Tab 1: Q&A Questions */}
          {activeTab === "qna" && (
            <div className="flex flex-1 flex-col overflow-hidden">
              {/* Questions Feed */}
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                {allQuestions.length === 0 ? (
                  <div className="flex h-40 flex-col items-center justify-center text-center text-xs text-muted-foreground">
                    <p>لا توجد أسئلة بعد</p>
                    <p className="mt-1 text-[11px]">يمكن للطلاب طرح الأسئلة وسيقوم المدرب بمراجعتها وعرضها.</p>
                  </div>
                ) : (
                  allQuestions.map((q) => {
                    const isFeatured = q.status === "FEATURED";
                    const isAnswered = q.status === "ANSWERED";

                    return (
                      <div
                        key={q.id}
                        className={`rounded-2xl border p-3 text-xs transition ${
                          isFeatured
                            ? "border-amber-500/50 bg-amber-500/10"
                            : isAnswered
                            ? "border-border/50 bg-muted/30 opacity-75"
                            : "border-border bg-card"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-foreground">
                            {q.student.name || q.student.username}
                          </span>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                              isFeatured
                                ? "bg-amber-500 text-white"
                                : isAnswered
                                ? "bg-muted text-muted-foreground"
                                : "bg-primary/10 text-primary"
                            }`}
                          >
                            {isFeatured ? "معروض الآن" : isAnswered ? "تمت الإجابة" : "جديد"}
                          </span>
                        </div>

                        <p className="mt-1.5 font-medium text-foreground leading-relaxed">
                          {q.question}
                        </p>

                        {/* Instructor Actions for Question */}
                        {isInstructor && (
                          <div className="mt-2.5 flex items-center justify-end gap-2 border-t border-border/50 pt-2">
                            {q.status !== "FEATURED" && (
                              <button
                                onClick={() => spotlightQuestion(q.id, "FEATURED")}
                                className="flex items-center gap-1 rounded-lg bg-primary/10 px-2 py-1 text-[10px] font-bold text-primary hover:bg-primary hover:text-primary-foreground"
                              >
                                <Sparkles className="h-3 w-3" />
                                <span>عرض للجميع</span>
                              </button>
                            )}

                            {q.status !== "ANSWERED" && (
                              <button
                                onClick={() => spotlightQuestion(q.id, "ANSWERED")}
                                className="flex items-center gap-1 rounded-lg bg-muted px-2 py-1 text-[10px] font-medium text-muted-foreground hover:bg-muted/80"
                              >
                                <Check className="h-3 w-3" />
                                <span>تمت الإجابة</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Student Ask Question Box */}
              {!isInstructor && (
                <form onSubmit={handleSendQuestion} className="border-t border-border p-3 bg-card">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="اطرح سؤالك هنا على المدرب..."
                      value={questionInput}
                      onChange={(e) => setQuestionInput(e.target.value)}
                      className="flex-1 rounded-xl border border-input bg-background px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                    <button
                      type="submit"
                      disabled={!questionInput.trim()}
                      className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5 rotate-180" />
                    </button>
                  </div>
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    سيصل سؤالك للمدرب مباشرة للموافقة وعرضه على الحاضرين.
                  </p>
                </form>
              )}
            </div>
          )}

          {/* Tab 2: Participants & Raised Hands */}
          {activeTab === "participants" && (
            <div className="flex-1 overflow-y-auto p-3 space-y-4">
              {/* Raised Hands Section (for Instructor) */}
              {isInstructor && raisedHands.length > 0 && (
                <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-3">
                  <h4 className="flex items-center gap-1.5 text-xs font-bold text-amber-600">
                    <Hand className="h-3.5 w-3.5" />
                    <span>طلبات المشاركة بالصوت ({raisedHands.length})</span>
                  </h4>
                  <div className="mt-2 space-y-2">
                    {raisedHands.map((student) => (
                      <div
                        key={student.id}
                        className="flex items-center justify-between rounded-xl bg-card p-2 text-xs border border-border"
                      >
                        <span className="font-semibold">{student.name || student.username}</span>
                        <button
                          onClick={() => setStudentSpeakerRole(student.id, "SPEAKER")}
                          disabled={activeStudentSpeakers.length >= 3}
                          className="rounded-lg bg-primary px-2.5 py-1 text-[11px] font-bold text-primary-foreground hover:opacity-90 disabled:opacity-50"
                        >
                          {activeStudentSpeakers.length >= 3 ? "المشاركون مكتملون (3)" : "قبول المشاركة"}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Active Speakers Section */}
              <div>
                <h4 className="text-xs font-bold text-muted-foreground mb-2">
                  المتحدثون الفعليون ({totalSpeakersCount}/4)
                </h4>
                <div className="space-y-1.5">
                  {/* Host */}
                  <div className="flex items-center justify-between rounded-xl bg-primary/5 p-2.5 text-xs border border-primary/20">
                    <div className="flex items-center gap-2">
                      <Shield className="h-4 w-4 text-primary" />
                      <span className="font-bold text-foreground">
                        {session.instructor.name || session.instructor.username} (المدرب)
                      </span>
                    </div>
                    <span className="text-[10px] font-semibold text-primary">المقدم</span>
                  </div>

                  {/* Active Students */}
                  {activeStudentSpeakers.map((speaker) => (
                    <div
                      key={speaker.id}
                      className="flex items-center justify-between rounded-xl bg-card p-2.5 text-xs border border-border"
                    >
                      <span className="font-semibold text-foreground">
                        {speaker.user.name || speaker.user.username}
                      </span>
                      {isInstructor && (
                        <button
                          onClick={() => setStudentSpeakerRole(speaker.userId, "VIEWER")}
                          className="text-xs font-medium text-destructive hover:underline"
                        >
                          إنهاء المشاركة
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Viewers list */}
              <div>
                <h4 className="text-xs font-bold text-muted-foreground mb-2">
                  الحضور والمشاهدون ({viewerCount})
                </h4>
                <p className="text-xs text-muted-foreground">
                  يشاهد بقية الطلاب البث في وضع الاستماع والمشاهدة، مع إمكانية التفاعل وطرح الأسئلة.
                </p>
              </div>
            </div>
          )}

          {/* Tab 3: Private Join Requests (Instructor Only) */}
          {activeTab === "requests" && isInstructor && (
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {joinRequests.filter((r) => r.status === "PENDING").length === 0 ? (
                <div className="flex h-40 flex-col items-center justify-center text-center text-xs text-muted-foreground">
                  <p>لا توجد طلبات انضمام قيد الانتظار</p>
                </div>
              ) : (
                joinRequests
                  .filter((r) => r.status === "PENDING")
                  .map((req) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between rounded-2xl border border-border bg-card p-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-foreground">
                          {req.student.name || req.student.username}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          طلب الانضمام للبث الخاص
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => reviewJoin(req.id, "ACCEPTED")}
                          className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                        >
                          قبول
                        </button>
                        <button
                          onClick={() => reviewJoin(req.id, "REJECTED")}
                          className="rounded-lg bg-destructive px-2.5 py-1 text-[11px] font-bold text-white hover:bg-destructive/90"
                        >
                          رفض
                        </button>
                      </div>
                    </div>
                  ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Paperclip,
  Save,
  ShieldCheck,
  UploadCloud,
  Video,
} from "lucide-react";
import { PageHeader } from "@/components/layout";
import { InstructorBackButton } from "@/components/instructor/instructor-back-button";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Switch,
  Textarea,
} from "@/components/ui";
import { useLanguage } from "@/context/language-context";
import { extractYouTubeVideoId } from "@/lib/video/video-hosting";

export default function InstructorLessonEditorPage() {
  const params = useParams<{ courseId: string; lessonId: string }>();
  const router = useRouter();
  const { locale, isRTL } = useLanguage();
  const isEn = locale === "en";
  const BackArrow = isRTL ? ArrowRight : ArrowLeft;

  const courseId = Array.isArray(params?.courseId)
    ? params.courseId[0]
    : params?.courseId;
  const lessonId = Array.isArray(params?.lessonId)
    ? params.lessonId[0]
    : params?.lessonId;
  const modulesHref = courseId
    ? `/instructor/my-courses/${courseId}/modules`
    : "/instructor/my-courses";

  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [requestingUpload, setRequestingUpload] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);

  const [courseTitle, setCourseTitle] = React.useState("");
  const [pricingType, setPricingType] = React.useState<"free" | "paid">("free");
  const [title, setTitle] = React.useState("");
  const [topic, setTopic] = React.useState("");
  const [contentType, setContentType] = React.useState<
    "text" | "video" | "file"
  >("text");
  const [textContent, setTextContent] = React.useState("");
  const [videoUrl, setVideoUrl] = React.useState("");
  const [cloudflareVideoUid, setCloudflareVideoUid] = React.useState("");
  const [streamUploadUrl, setStreamUploadUrl] = React.useState<string | null>(
    null,
  );
  const [attachmentUrl, setAttachmentUrl] = React.useState("");
  const [attachmentName, setAttachmentName] = React.useState("");
  const [durationMinutes, setDurationMinutes] = React.useState("");
  const [levelType, setLevelType] = React.useState<"basic" | "advanced">(
    "basic",
  );
  const [isFreePreview, setIsFreePreview] = React.useState(false);

  React.useEffect(() => {
    if (!courseId || !lessonId) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/instructor/courses/${courseId}/lessons/${lessonId}`,
          { credentials: "include" },
        );
        const data = await res.json();
        if (!res.ok || !data.success || !data.data?.lesson) {
          throw new Error(
            data.message || (isEn ? "Lesson not found." : "الدرس غير موجود."),
          );
        }
        if (cancelled) return;
        const l = data.data.lesson;
        setCourseTitle(data.data.course?.title ?? "");
        setPricingType(data.data.course?.pricingType ?? "free");
        setTitle(l.title);
        setTopic(l.topic ?? "");
        setContentType(l.contentType);
        setTextContent(l.textContent ?? "");
        setVideoUrl(l.videoUrl ?? "");
        setCloudflareVideoUid(l.cloudflareVideoUid ?? "");
        setAttachmentUrl(l.attachmentUrl ?? "");
        setAttachmentName(l.attachmentName ?? "");
        setDurationMinutes(
          l.durationMinutes != null ? String(l.durationMinutes) : "",
        );
        setLevelType(l.levelType ?? "basic");
        setIsFreePreview(Boolean(l.isFreePreview));
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : isEn
                ? "Unable to load lesson."
                : "تعذر جلب الدرس.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [courseId, lessonId]);

  async function handleRequestStreamUpload() {
    if (!courseId || requestingUpload) return;
    setRequestingUpload(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(
        `/api/instructor/courses/${courseId}/stream-upload`,
        { method: "POST", credentials: "include" },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          data.message ||
            (isEn ? "Unable to request upload URL." : "تعذر طلب رابط الرفع."),
        );
      }
      setCloudflareVideoUid(data.data.uid);
      setStreamUploadUrl(data.data.uploadURL);
      setSuccess(
        isEn
          ? "Cloudflare Stream direct upload URL ready."
          : "تم إنشاء معرّف ورابط الرفع المباشر في Cloudflare Stream.",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEn
            ? "Unable to request upload URL."
            : "تعذر طلب رابط الرفع.",
      );
    } finally {
      setRequestingUpload(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!courseId || !lessonId || saving) return;
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch(
        `/api/instructor/courses/${courseId}/lessons/${lessonId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            title: title.trim(),
            topic: topic.trim() || null,
            contentType,
            textContent: textContent.trim() || null,
            videoUrl:
              contentType === "video" && pricingType === "free"
                ? videoUrl.trim()
                : null,
            cloudflareVideoUid:
              contentType === "video" && pricingType === "paid"
                ? cloudflareVideoUid.trim()
                : null,
            attachmentUrl: attachmentUrl.trim() || null,
            attachmentName: attachmentName.trim() || null,
            durationMinutes: durationMinutes.trim()
              ? Number(durationMinutes)
              : null,
            levelType,
            isFreePreview,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "تعذر حفظ الدرس");
      }
      setSuccess(isEn ? "Lesson saved." : "تم حفظ محتوى الدرس بنجاح.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر حفظ الدرس");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-1/3" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  if (!title && error) {
    return (
      <EmptyState
        title={isEn ? "Lesson not found" : "تعذر العثور على الدرس"}
        description={error}
        actionLabel={isEn ? "Back to Modules" : "العودة إلى الوحدات"}
        onAction={() => router.push(modulesHref)}
      />
    );
  }

  const ytPreviewId =
    pricingType === "free" && videoUrl ? extractYouTubeVideoId(videoUrl) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEn ? "Lesson Editor" : "محرر الدرس"}
        description={`${courseTitle} • ${
          pricingType === "paid"
            ? isEn
              ? "Paid Course — Cloudflare Stream"
              : "دورة مدفوعة — استضافة Cloudflare Stream"
            : isEn
              ? "Free Course — YouTube"
              : "دورة مجانية — استضافة YouTube"
        }`}
        breadcrumbItems={[
          { label: isEn ? "Instructor" : "لوحة المدرب", href: "/instructor" },
          {
            label: isEn ? "My Courses" : "دوراتي",
            href: "/instructor/my-courses",
          },
          { label: isEn ? "Modules" : "الوحدات", href: modulesHref },
          { label: title || (isEn ? "Lesson" : "الدرس") },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link href="/instructor/skills">
                <span>
                  {isEn ? "Link Skills & Topics" : "ربط المهارات والموضوعات"}
                </span>
              </Link>
            </Button>
            <InstructorBackButton
              fallbackHref={modulesHref}
              labelAr="العودة إلى الوحدات"
              labelEn="Back to Modules"
            />
          </div>
        }
      />

      <form onSubmit={handleSave} className="space-y-6">
        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}
        {success && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{success}</span>
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {isEn ? "Lesson Settings & Content" : "إعدادات ومحتوى الدرس"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-2 sm:col-span-2">
                <label className="block text-sm font-medium text-[var(--color-text)]">
                  {isEn ? "Lesson Title" : "عنوان الدرس"}
                </label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2 sm:col-span-3">
                <label className="block text-sm font-medium text-[var(--color-text)]">
                  {isEn ? "Lesson Topic" : "موضوع الدرس"}
                </label>
                <Input
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder={
                    isEn
                      ? "e.g. Database Normalization & Foreign Keys"
                      : "مثال: تصميم الجداول والعلاقات الأساسية"
                  }
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium text-[var(--color-text)]">
                  {isEn ? "Content Type" : "نوع المحتوى"}
                </label>
                <Select
                  value={contentType}
                  onValueChange={(v) =>
                    setContentType(v as "text" | "video" | "file")
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="text">
                      {isEn ? "Text" : "نص"}
                    </SelectItem>
                    <SelectItem value="video">
                      {isEn ? "Video" : "فيديو"}
                    </SelectItem>
                    <SelectItem value="file">
                      {isEn ? "Attachment" : "مرفق"}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-[var(--color-text)]">
                  {isEn ? "Lesson Level" : "مستوى الدرس"}
                </label>
                <Select
                  value={levelType}
                  onValueChange={(v) => setLevelType(v as "basic" | "advanced")}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="basic">
                      {isEn ? "Basic" : "أساسي"}
                    </SelectItem>
                    <SelectItem value="advanced">
                      {isEn ? "Advanced" : "متقدم"}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium text-[var(--color-text)]">
                  {isEn ? "Duration (Minutes)" : "المدة (بالدقائق)"}
                </label>
                <Input
                  type="number"
                  min={0}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                  placeholder="15"
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border border-[var(--color-border)] px-4 py-2.5">
                <span className="text-sm font-medium text-[var(--color-text)]">
                  {isEn ? "Free Preview" : "درس تجريبي مجاني"}
                </span>
                <Switch
                  checked={isFreePreview}
                  onCheckedChange={setIsFreePreview}
                />
              </div>
            </div>

            {/* المحتوى النصي */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-[var(--color-text)]">
                {isEn ? "Text Content" : "المحتوى النصي للدرس"}
              </label>
              <Textarea
                rows={6}
                value={textContent}
                onChange={(e) => setTextContent(e.target.value)}
                placeholder={
                  isEn
                    ? "Write lesson explanation, notes, or summary..."
                    : "اكتب شرح الدرس أو الملاحظات التعليمية..."
                }
              />
            </div>

            {/* محرر الفيديو حسب نوع الدورة */}
            {contentType === "video" && (
              <div className="space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]/30 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Video
                      className="h-4 w-4 text-blue-400"
                      aria-hidden="true"
                    />
                    <h3 className="text-sm font-semibold text-[var(--color-text)]">
                      {pricingType === "paid"
                        ? isEn
                          ? "Cloudflare Stream (Paid Course)"
                          : "فيديو Cloudflare Stream (دورة مدفوعة)"
                        : isEn
                          ? "YouTube Video (Free Course)"
                          : "فيديو YouTube (دورة مجانية)"}
                    </h3>
                  </div>
                  <Badge variant={pricingType === "paid" ? "default" : "success"}>
                    {pricingType === "paid" ? "Cloudflare Stream" : "YouTube"}
                  </Badge>
                </div>

                {pricingType === "free" ? (
                  <div className="space-y-3">
                    <Input
                      value={videoUrl}
                      onChange={(e) => setVideoUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="dir-ltr text-left"
                    />
                    <p className="text-xs text-[var(--color-text-muted)]">
                      {isEn
                        ? "Free courses use YouTube links. You can upload to your YouTube channel and paste the link here."
                        : "تعتمد الدورات المجانية على روابط YouTube. إذا لم يكن لديك حساب YouTube يمكنك إنشاؤه ورفع الفيديو ثم لصق الرابط هنا."}
                    </p>
                    {ytPreviewId && (
                      <div className="aspect-video overflow-hidden rounded-lg border border-[var(--color-border)]">
                        <iframe
                          src={`https://www.youtube.com/embed/${ytPreviewId}`}
                          title={title}
                          className="h-full w-full"
                          allowFullScreen
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Input
                        value={cloudflareVideoUid}
                        onChange={(e) => setCloudflareVideoUid(e.target.value)}
                        placeholder={
                          isEn
                            ? "Cloudflare Stream Video UID"
                            : "معرّف الفيديو في Cloudflare Stream (UID)"
                        }
                        className="dir-ltr text-left"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="shrink-0 gap-1.5"
                        isLoading={requestingUpload}
                        disabled={requestingUpload}
                        onClick={handleRequestStreamUpload}
                      >
                        <UploadCloud className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {isEn
                            ? "Request Direct Upload"
                            : "طلب رابط رفع مباشر"}
                        </span>
                      </Button>
                    </div>
                    {streamUploadUrl && (
                      <p className="break-all rounded border border-[var(--color-border)] bg-[var(--color-surface)] p-2 text-[11px] text-[var(--color-text-muted)] dir-ltr">
                        Upload URL: {streamUploadUrl}
                      </p>
                    )}
                    {cloudflareVideoUid.trim() && (
                      <div className="aspect-video overflow-hidden rounded-lg border border-[var(--color-border)]">
                        <iframe
                          src={`https://iframe.videodelivery.net/${cloudflareVideoUid.trim()}`}
                          title={title}
                          className="h-full w-full"
                          allowFullScreen
                        />
                      </div>
                    )}
                    <div className="flex items-start gap-2 rounded-lg border border-blue-500/20 bg-blue-500/5 p-3 text-xs text-[var(--color-text-muted)]">
                      <ShieldCheck
                        className="mt-0.5 h-4 w-4 shrink-0 text-blue-400"
                        aria-hidden="true"
                      />
                      <span>
                        {isEn
                          ? "Paid videos are never stored in MySQL or on the app server. Playback uses short-lived signed URLs verified server-side after enrollment & payment."
                          : "لا تُخزّن ملفات الفيديو داخل MySQL أو خادم المشروع؛ يُحفظ معرّف الفيديو فقط ويُبث عبر روابط موقعة مقيّدة الصلاحية بعد التحقق من التسجيل والدفع في الخادم (مع العلم أن الحماية تقلل التنزيل ولا تمنع تسجيل الشاشة بالكامل)."}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* المرفقات */}
            <div className="space-y-3 rounded-xl border border-[var(--color-border)] p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
                <Paperclip className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <span>{isEn ? "Attachments (Optional)" : "المرفقات (اختياري)"}</span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  value={attachmentName}
                  onChange={(e) => setAttachmentName(e.target.value)}
                  placeholder={isEn ? "Attachment name" : "اسم الملف المرفق"}
                />
                <Input
                  value={attachmentUrl}
                  onChange={(e) => setAttachmentUrl(e.target.value)}
                  placeholder="https://..."
                  className="dir-ltr text-left"
                />
              </div>
            </div>
          </CardContent>

          <CardFooter className="flex justify-between gap-3 border-t border-[var(--color-border)] px-6 py-4">
            <Button asChild type="button" variant="outline" size="sm">
              <Link href={modulesHref}>
                {isEn ? "Back" : "العودة"}
              </Link>
            </Button>
            <Button
              type="submit"
              size="sm"
              className="gap-1.5"
              isLoading={saving}
              disabled={saving}
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>{isEn ? "Save Lesson" : "حفظ الدرس"}</span>
            </Button>
          </CardFooter>
        </Card>
      </form>
    </div>
  );
}

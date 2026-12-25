"use client";

import * as React from "react";
import {
  CheckCircle2,
  ExternalLink,
  Link2,
  ShieldCheck,
  Unlink,
  Video,
} from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { useLanguage } from "@/context/language-context";
import { instructorFetch } from "@/lib/api/instructor-fetch";
import type { InstructorCoursePricing } from "@/stores/instructor-store";

interface YouTubeStatusData {
  oauthConfigured: boolean;
  missingEnvKeys: string[];
  connected: boolean;
  channelId: string | null;
  channelTitle: string | null;
}

interface CloudflareStatusData {
  configured: boolean;
  missingEnvKeys: string[];
}

export function CourseVideoPlatformPanel({
  pricingType,
  returnTo,
}: {
  pricingType: InstructorCoursePricing;
  returnTo: string;
}) {
  const { locale } = useLanguage();
  const isEn = locale === "en";

  const [ytStatus, setYtStatus] = React.useState<YouTubeStatusData | null>(
    null,
  );
  const [cfStatus, setCfStatus] = React.useState<CloudflareStatusData | null>(
    null,
  );
  const [busy, setBusy] = React.useState(false);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        if (pricingType === "free") {
          const res = await instructorFetch("/api/instructor/youtube/status");
          const data = await res.json();
          if (!cancelled && res.ok && data.success) {
            setYtStatus(data.data);
          }
        } else {
          const res = await instructorFetch(
            "/api/instructor/cloudflare/status",
          );
          const data = await res.json();
          if (!cancelled && res.ok && data.success) {
            setCfStatus(data.data);
          }
        }
      } catch {
        // Non-blocking status fetch
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [pricingType]);

  function handleConnectYouTube() {
    if (!ytStatus?.oauthConfigured) {
      setFeedback(
        isEn
          ? `Google OAuth is not configured on the server yet (${ytStatus?.missingEnvKeys.join(", ") || "GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET"}).`
          : `تكامل Google OAuth غير مهيأ بعد في الخادم؛ يلزم إضافة (${ytStatus?.missingEnvKeys.join("، ") || "GOOGLE_CLIENT_ID، GOOGLE_CLIENT_SECRET"}) في ملف البيئة.`,
      );
      return;
    }
    window.location.href = `/api/instructor/youtube/connect?returnTo=${encodeURIComponent(returnTo)}`;
  }

  async function handleDisconnectYouTube() {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await instructorFetch("/api/instructor/youtube/status", {
        method: "DELETE",
      });
      if (res.ok) {
        setYtStatus((prev) =>
          prev
            ? { ...prev, connected: false, channelId: null, channelTitle: null }
            : prev,
        );
        setFeedback(
          isEn ? "YouTube channel disconnected." : "تم فصل قناة YouTube بنجاح.",
        );
      }
    } finally {
      setBusy(false);
    }
  }

  if (pricingType === "free") {
    return (
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Video className="h-4 w-4 text-red-500" aria-hidden="true" />
            <span>{isEn ? "YouTube Channel" : "قناة YouTube"}</span>
          </CardTitle>
          <Badge variant={ytStatus?.connected ? "success" : "secondary"}>
            {ytStatus?.connected
              ? isEn
                ? "Connected"
                : "متصلة"
              : isEn
                ? "Not Connected"
                : "غير مربوطة"}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-[var(--color-text-secondary)]">
            {isEn
              ? "Free courses use YouTube for video hosting. Connect your official YouTube channel via Google OAuth without sharing your password."
              : "تعتمد الدورات المجانية على YouTube لاستضافة الفيديوهات. اربط قناتك الرسمية عبر تفويض Google الرسمي دون إدخال كلمة المرور داخل المنصة."}
          </p>

          {ytStatus?.connected ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5">
              <div className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {isEn ? "Connected channel: " : "القناة المربوطة: "}
                  <strong>{ytStatus.channelTitle}</strong>
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDisconnectYouTube}
                disabled={busy}
                className="gap-1.5"
              >
                <Unlink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? "Disconnect" : "فصل القناة"}</span>
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                size="sm"
                onClick={handleConnectYouTube}
                disabled={busy}
                className="gap-1.5"
              >
                <Link2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isEn
                    ? "Connect My YouTube Channel"
                    : "ربط قناتي على YouTube"}
                </span>
              </Button>
              <Button
                asChild
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
              >
                <a
                  href="https://www.youtube.com/create_channel"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isEn
                      ? "Create YouTube Channel"
                      : "إنشاء قناة على YouTube"}
                  </span>
                </a>
              </Button>
            </div>
          )}

          {ytStatus && !ytStatus.oauthConfigured && (
            <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-600 dark:text-amber-400">
              {isEn
                ? `Missing server keys for live OAuth: ${ytStatus.missingEnvKeys.join(", ")}`
                : `مفاتيح التهيئة المطلوبة في الخادم لتفعيل OAuth المباشر: ${ytStatus.missingEnvKeys.join("، ")}`}
            </p>
          )}

          {feedback && (
            <p className="text-xs text-[var(--color-text-secondary)]">
              {feedback}
            </p>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <ShieldCheck className="h-4 w-4 text-blue-500" aria-hidden="true" />
          <span>
            {isEn
              ? "Video Hosting Platform (Cloudflare Stream)"
              : "منصة استضافة الفيديو (Cloudflare Stream)"}
          </span>
        </CardTitle>
        <Badge variant={cfStatus?.configured ? "success" : "secondary"}>
          {cfStatus?.configured
            ? isEn
              ? "Connected"
              : "مهيأة ومتصلة"
            : isEn
              ? "Needs API Keys"
              : "بانتظار المفاتيح"}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-[var(--color-text-secondary)]">
          {isEn
            ? "Paid courses use Cloudflare Stream so videos are never stored on the app server or MySQL and remain protected for verified enrolled students."
            : "تعتمد الدورات المدفوعة على Cloudflare Stream لاستضافة الفيديوهات دون تخزينها في الخادم أو MySQL، مع حماية البث للطلاب المسجلين فقط وضمان وصولهم مدى الحياة."}
        </p>

        {cfStatus && !cfStatus.configured && (
          <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-600 dark:text-amber-400">
            {isEn
              ? `Direct upload requires server configuration: ${cfStatus.missingEnvKeys.join(", ")}`
              : `لرفع الفيديوهات مباشرة من المنصة يلزم إضافة المفاتيح في الخادم: ${cfStatus.missingEnvKeys.join("، ")}`}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

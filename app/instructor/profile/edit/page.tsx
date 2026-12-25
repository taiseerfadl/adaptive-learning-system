"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Save, Upload, User as UserIcon } from "lucide-react";
import { PageHeader } from "@/components/layout";
import { InstructorBackButton } from "@/components/instructor/instructor-back-button";
import {
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
  Skeleton,
} from "@/components/ui";
import { useAuth } from "@/context/auth-context";
import { useLanguage } from "@/context/language-context";
import { instructorFetch } from "@/lib/api/instructor-fetch";

interface InstructorProfileData {
  id: number;
  name: string | null;
  username: string;
  email: string | null;
  phoneNumber: string | null;
  profileImageUrl: string | null;
  status: string;
  instructor?: {
    instructorType: string | null;
    academicId: string | null;
    cvUrl: string | null;
  } | null;
}

export default function InstructorProfileEditPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const { locale } = useLanguage();
  const isEn = locale === "en";

  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [uploadingAvatar, setUploadingAvatar] = React.useState(false);
  const [avatarError, setAvatarError] = React.useState(false);
  const [avatarNotice, setAvatarNotice] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);

  const [username, setUsername] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [name, setName] = React.useState("");
  const [phoneNumber, setPhoneNumber] = React.useState("");
  const [profileImageUrl, setProfileImageUrl] = React.useState("");
  const [academicId, setAcademicId] = React.useState("");
  const [cvUrl, setCvUrl] = React.useState("");

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await instructorFetch("/api/instructor/profile");
        const data = await res.json();
        if (!res.ok || !data.success || !data.data?.profile) {
          throw new Error(
            data.message ||
              (isEn
                ? "Unable to load profile data."
                : "تعذر جلب بيانات الملف الشخصي."),
          );
        }
        if (cancelled) return;
        const p: InstructorProfileData = data.data.profile;
        setUsername(p.username ?? "");
        setEmail(p.email ?? "");
        setName(p.name ?? "");
        setPhoneNumber(p.phoneNumber ?? "");
        setProfileImageUrl(p.profileImageUrl ?? "");
        setAvatarError(false);
        setAcademicId(p.instructor?.academicId ?? "");
        setCvUrl(p.instructor?.cvUrl ?? "");
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : isEn
                ? "Unable to load profile data."
                : "تعذر جلب بيانات الملف الشخصي.",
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
  }, [isEn]);

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || uploadingAvatar) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      setError(
        isEn
          ? "Unsupported image format. Please choose JPG, PNG, or WEBP."
          : "صيغة الصورة غير مدعومة. الصيغ المسموحة: JPG، PNG، WEBP.",
      );
      e.target.value = "";
      return;
    }

    if (file.size <= 0 || file.size > 5 * 1024 * 1024) {
      setError(
        isEn
          ? "Image size must not exceed 5 MB."
          : "حجم الصورة يجب ألا يتجاوز 5 ميجابايت.",
      );
      e.target.value = "";
      return;
    }

    setUploadingAvatar(true);
    setError(null);
    setAvatarNotice(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await instructorFetch("/api/upload/image", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.data?.url) {
        const apiMsg =
          typeof data.message === "string" &&
          (!isEn || !/[\u0600-\u06FF]/.test(data.message))
            ? data.message
            : null;
        throw new Error(
          apiMsg ||
            (isEn ? "Failed to upload avatar." : "تعذر رفع الصورة الشخصية."),
        );
      }
      setProfileImageUrl(data.data.url);
      setAvatarError(false);
      setAvatarNotice(
        isEn
          ? "Photo uploaded. Click Save Changes to apply it to your profile."
          : "تم رفع الصورة بنجاح. اضغط على «حفظ التغييرات» لتثبيتها في ملفك الشخصي.",
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setError(
        msg && (!isEn || !/[\u0600-\u06FF]/.test(msg))
          ? msg
          : isEn
            ? "Failed to upload avatar."
            : "تعذر رفع الصورة الشخصية.",
      );
    } finally {
      setUploadingAvatar(false);
      e.target.value = "";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;

    if (name.trim().length < 2) {
      setError(
        isEn
          ? "Full name must be at least 2 characters."
          : "الاسم الكامل يجب ألا يقل عن حرفين.",
      );
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await instructorFetch("/api/instructor/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phoneNumber: phoneNumber.trim() || null,
          profileImageUrl: profileImageUrl.trim() || null,
          academicId: academicId.trim() || null,
          cvUrl: cvUrl.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          data.message ||
            (isEn
              ? "Failed to save profile changes."
              : "تعذر حفظ تعديلات الملف الشخصي."),
        );
      }

      await refreshUser();
      setSuccess(
        isEn
          ? "Profile updated successfully."
          : "تم حفظ تعديلات الملف الشخصي بنجاح.",
      );
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEn
            ? "Failed to save profile changes."
            : "تعذر حفظ تعديلات الملف الشخصي.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEn ? "Edit Instructor Profile" : "تعديل الملف الشخصي"}
        description={
          isEn
            ? "Update your display name, contact number, and profile avatar."
            : "حدّث اسمك الكامل ورقم الهاتف والصورة الشخصية وبياناتك المهنية."
        }
        breadcrumbItems={[
          { label: isEn ? "Instructor" : "لوحة المدرب", href: "/instructor" },
          {
            label: isEn ? "Profile" : "الملف الشخصي",
            href: "/instructor/profile",
          },
          { label: isEn ? "Edit" : "تعديل" },
        ]}
        actions={
          <InstructorBackButton
            fallbackHref="/instructor/profile"
            labelAr="العودة للملف الشخصي"
            labelEn="Back to Profile"
          />
        }
      />

      {loading ? (
        <Skeleton className="h-80 w-full rounded-xl" />
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-500"
            >
              {error}
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{success}</span>
            </div>
          )}

          <Card>
            <CardContent className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                {profileImageUrl.trim() && !avatarError ? (
                  <img
                    src={profileImageUrl.trim()}
                    alt={name || username}
                    onError={() => setAvatarError(true)}
                    className="h-20 w-20 shrink-0 rounded-full border border-[var(--color-border)] object-cover"
                  />
                ) : (
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
                    <UserIcon className="h-8 w-8" />
                  </div>
                )}
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-[var(--color-text)]">
                    {isEn ? "Profile Avatar" : "الصورة الشخصية"}
                  </h2>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {isEn
                      ? "Upload JPG, PNG, or WEBP (max 5 MB)."
                      : "ارفع صورة بصيغة JPG أو PNG أو WEBP (بحد أقصى 5 ميجابايت)."}
                  </p>
                  {avatarNotice && (
                    <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      {avatarNotice}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label
                  aria-disabled={uploadingAvatar || saving}
                  className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--color-border)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-elevated)] aria-disabled:pointer-events-none aria-disabled:opacity-60"
                >
                  <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {uploadingAvatar
                      ? isEn
                        ? "Uploading..."
                        : "جارٍ الرفع..."
                      : profileImageUrl.trim()
                        ? isEn
                          ? "Change Photo"
                          : "تغيير الصورة"
                        : isEn
                          ? "Upload Photo"
                          : "رفع صورة"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleAvatarUpload}
                    disabled={uploadingAvatar || saving}
                    className="hidden"
                  />
                </label>
                {profileImageUrl.trim() && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setProfileImageUrl("");
                      setAvatarError(false);
                      setAvatarNotice(null);
                    }}
                    disabled={saving || uploadingAvatar}
                  >
                    {isEn ? "Remove" : "إزالة"}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {isEn ? "Personal Information" : "البيانات الشخصية والمهنية"}
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[var(--color-text)]">
                  {isEn ? "Full Name *" : "الاسم الكامل *"}
                </label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={saving}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[var(--color-text)]">
                  {isEn ? "Phone Number" : "رقم الهاتف"}
                </label>
                <Input
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  dir="ltr"
                  className="text-left"
                  disabled={saving}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[var(--color-text-secondary)]">
                  {isEn ? "Username" : "اسم المستخدم"}
                </label>
                <Input value={username} dir="ltr" className="text-left" readOnly />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[var(--color-text-secondary)]">
                  {isEn ? "Email Address" : "البريد الإلكتروني"}
                </label>
                <Input value={email || "—"} dir="ltr" className="text-left" readOnly />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[var(--color-text)]">
                  {isEn ? "Academic / Trainer ID" : "المعرف الأكاديمي / المهني"}
                </label>
                <Input
                  value={academicId}
                  onChange={(e) => setAcademicId(e.target.value)}
                  disabled={saving}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[var(--color-text)]">
                  {isEn ? "CV / Portfolio Link" : "رابط السيرة الذاتية"}
                </label>
                <Input
                  value={cvUrl}
                  onChange={(e) => setCvUrl(e.target.value)}
                  placeholder="https://..."
                  dir="ltr"
                  className="text-left"
                  disabled={saving}
                />
              </div>
            </CardContent>
            <CardFooter className="flex flex-wrap items-center justify-end gap-3 border-t border-[var(--color-border)] px-6 py-4">
              <Button asChild type="button" variant="outline" size="sm">
                <Link href="/instructor/profile">
                  {isEn ? "Cancel" : "إلغاء"}
                </Link>
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={saving || uploadingAvatar}
                isLoading={saving}
                className="gap-1.5"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>{isEn ? "Save Changes" : "حفظ التعديلات"}</span>
              </Button>
            </CardFooter>
          </Card>
        </form>
      )}
    </div>
  );
}

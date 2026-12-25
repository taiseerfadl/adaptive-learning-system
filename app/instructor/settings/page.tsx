"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { CheckCircle2, KeyRound, LogOut, Moon, Sun } from "lucide-react";
import { PageHeader } from "@/components/layout";
import { InstructorBackButton } from "@/components/instructor/instructor-back-button";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Switch,
} from "@/components/ui";
import { useAuth } from "@/context/auth-context";
import { useLanguage } from "@/context/language-context";
import { instructorFetch } from "@/lib/api/instructor-fetch";

interface ActiveSessionInfo {
  id: string;
  isCurrent: boolean;
  createdAt: string;
  expiresAt: string;
}

const NOTIF_PREFS_KEY = "instructor_notification_prefs_v1";

export default function InstructorSettingsPage() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { locale, setLocale } = useLanguage();
  const { theme, setTheme } = useTheme();
  const isEn = locale === "en";

  const [notifEnroll, setNotifEnroll] = React.useState(true);
  const [notifActivity, setNotifActivity] = React.useState(true);
  const [notifLesson, setNotifLesson] = React.useState(false);

  const [showPwForm, setShowPwForm] = React.useState(false);
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [savingPw, setSavingPw] = React.useState(false);
  const [sessions, setSessions] = React.useState<ActiveSessionInfo[]>([]);
  const [terminatingOthers, setTerminatingOthers] = React.useState(false);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const loadSessions = React.useCallback(async () => {
    try {
      const res = await instructorFetch("/api/auth/sessions");
      const data = await res.json();
      if (res.ok && data.success) {
        setSessions(data.data?.sessions ?? []);
      }
    } catch {
      // Non-blocking session fetch
    }
  }, []);

  React.useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  async function handleTerminateOtherSessions() {
    if (terminatingOthers) return;
    setTerminatingOthers(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await instructorFetch("/api/auth/sessions", {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          data.message ||
            (isEn
              ? "Failed to sign out other sessions."
              : "تعذر إنهاء الجلسات الأخرى."),
        );
      }
      setFeedback(
        isEn
          ? "Other active sessions signed out."
          : "تم إنهاء جميع الجلسات الأخرى بنجاح.",
      );
      await loadSessions();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEn
            ? "Failed to sign out other sessions."
            : "تعذر إنهاء الجلسات الأخرى.",
      );
    } finally {
      setTerminatingOthers(false);
    }
  }
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    try {
      const saved = localStorage.getItem(NOTIF_PREFS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.notifEnroll === "boolean")
          setNotifEnroll(parsed.notifEnroll);
        if (typeof parsed.notifActivity === "boolean")
          setNotifActivity(parsed.notifActivity);
        if (typeof parsed.notifLesson === "boolean")
          setNotifLesson(parsed.notifLesson);
      }
    } catch {
      // Ignore invalid localStorage
    }
  }, []);

  function handleSaveNotifPrefs() {
    setError(null);
    try {
      localStorage.setItem(
        NOTIF_PREFS_KEY,
        JSON.stringify({ notifEnroll, notifActivity, notifLesson }),
      );
      setFeedback(
        isEn
          ? "Notification preferences saved."
          : "تم حفظ إعدادات الإشعارات بنجاح.",
      );
    } catch {
      setError(
        isEn
          ? "Unable to save preferences."
          : "تعذر حفظ الإعدادات محليًا.",
      );
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    if (newPassword !== confirmPassword) {
      setError(
        isEn
          ? "New password and confirmation do not match."
          : "كلمة المرور الجديدة وتأكيدها غير متطابقين.",
      );
      return;
    }

    setSavingPw(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          data.message ||
            (isEn
              ? "Unable to update password."
              : "تعذر تحديث كلمة المرور."),
        );
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowPwForm(false);
      setFeedback(
        isEn
          ? "Password updated successfully."
          : "تم تحديث كلمة المرور بنجاح.",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEn
            ? "Unable to update password."
            : "تعذر تحديث كلمة المرور.",
      );
    } finally {
      setSavingPw(false);
    }
  }

  async function handleLogout() {
    await logout();
    router.push("/login");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEn ? "Settings" : "الإعدادات"}
        description={
          isEn
            ? "Manage account security, language direction, appearance theme, and notifications."
            : "إعدادات الحساب، اللغة والاتجاه، الإشعارات، المظهر، والأمان."
        }
        breadcrumbItems={[
          { label: isEn ? "Instructor" : "لوحة المدرب", href: "/instructor" },
          { label: isEn ? "Settings" : "الإعدادات" },
        ]}
        actions={<InstructorBackButton fallbackHref="/instructor" />}
      />

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-500"
        >
          {error}
        </div>
      )}

      {feedback && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      )}

      {/* 1. Account Settings */}
      <Card>
        <CardHeader className="border-b border-[var(--color-border)] pb-3">
          <CardTitle className="text-base">
            {isEn ? "1. Account Settings" : "1. إعدادات الحساب"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[var(--color-text)]">
                {isEn ? "Account Email" : "البريد الإلكتروني للحساب"}
              </label>
              <Input value={user?.email || "—"} dir="ltr" readOnly />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                onClick={() => setShowPwForm((prev) => !prev)}
                className="gap-2"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span>{isEn ? "Change Password" : "تغيير كلمة المرور"}</span>
              </Button>
            </div>
          </div>

          {showPwForm && (
            <form
              onSubmit={handleChangePassword}
              className="grid grid-cols-1 gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-elevated)]/40 p-4 sm:grid-cols-3"
            >
              <Input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder={
                  isEn ? "Current password" : "كلمة المرور الحالية"
                }
                required
              />
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={isEn ? "New password" : "كلمة المرور الجديدة"}
                required
              />
              <Input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={
                  isEn ? "Confirm new password" : "تأكيد كلمة المرور الجديدة"
                }
                required
              />
              <div className="flex items-center gap-2 sm:col-span-3">
                <Button type="submit" disabled={savingPw}>
                  {savingPw
                    ? isEn
                      ? "Updating..."
                      : "جارٍ التحديث..."
                    : isEn
                      ? "Save Password"
                      : "حفظ كلمة المرور"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowPwForm(false)}
                >
                  {isEn ? "Cancel" : "إلغاء"}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* 2. Language & 4. Interface Appearance */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card>
          <CardHeader className="border-b border-[var(--color-border)] pb-3">
            <CardTitle className="text-base">
              {isEn ? "2. Language & Direction" : "2. إعدادات اللغة والاتجاه"}
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 pt-5">
            <button
              type="button"
              onClick={() => setLocale("ar")}
              className={`rounded-lg border p-3 text-sm font-medium transition-colors ${
                locale === "ar"
                  ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-primary)]"
                  : "border-[var(--color-border)] text-[var(--color-text)] hover:bg-[var(--color-surface-elevated)]"
              }`}
            >
              {isEn ? "Arabic (RTL)" : "العربية (من اليمين لليسار)"}
            </button>
            <button
              type="button"
              onClick={() => setLocale("en")}
              className={`rounded-lg border p-3 text-sm font-medium transition-colors ${
                locale === "en"
                  ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-primary)]"
                  : "border-[var(--color-border)] text-[var(--color-text)] hover:bg-[var(--color-surface-elevated)]"
              }`}
            >
              {isEn ? "English (LTR)" : "الإنجليزية (من اليسار لليمين)"}
            </button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-[var(--color-border)] pb-3">
            <CardTitle className="text-base">
              {isEn ? "3. Interface Appearance" : "3. إعدادات المظهر"}
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 pt-5">
            <button
              type="button"
              onClick={() => setTheme("light")}
              className={`flex items-center justify-center gap-2 rounded-lg border p-3 text-sm font-medium transition-colors ${
                theme === "light"
                  ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-primary)]"
                  : "border-[var(--color-border)] text-[var(--color-text)] hover:bg-[var(--color-surface-elevated)]"
              }`}
            >
              <Sun className="h-4 w-4" aria-hidden="true" />
              <span>{isEn ? "Light Mode" : "الوضع الفاتح"}</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme("dark")}
              className={`flex items-center justify-center gap-2 rounded-lg border p-3 text-sm font-medium transition-colors ${
                theme === "dark"
                  ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-primary)]"
                  : "border-[var(--color-border)] text-[var(--color-text)] hover:bg-[var(--color-surface-elevated)]"
              }`}
            >
              <Moon className="h-4 w-4" aria-hidden="true" />
              <span>{isEn ? "Dark Mode" : "الوضع الداكن"}</span>
            </button>
          </CardContent>
        </Card>
      </div>

      {/* 4. Notification Preferences */}
      <Card>
        <CardHeader className="border-b border-[var(--color-border)] pb-3">
          <CardTitle className="text-base">
            {isEn ? "4. Notification Preferences" : "4. إعدادات الإشعارات"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-[var(--color-text)]">
              {isEn
                ? "New student enrollment alerts"
                : "إشعارات تسجيل الطلاب الجدد"}
            </span>
            <Switch checked={notifEnroll} onCheckedChange={setNotifEnroll} />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-[var(--color-text)]">
              {isEn
                ? "Course activity notifications"
                : "إشعارات الأنشطة داخل الدورات"}
            </span>
            <Switch
              checked={notifActivity}
              onCheckedChange={setNotifActivity}
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-[var(--color-text)]">
              {isEn ? "Lesson completion alerts" : "إشعارات إكمال الدروس"}
            </span>
            <Switch checked={notifLesson} onCheckedChange={setNotifLesson} />
          </div>
          <div className="flex justify-end pt-2">
            <Button type="button" onClick={handleSaveNotifPrefs}>
              {isEn ? "Save Settings" : "حفظ الإعدادات"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 5. Privacy & Security */}
      <Card>
        <CardContent className="space-y-4 p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-[var(--color-text)]">
                {isEn ? "5. Privacy & Security" : "5. إعدادات الخصوصية والأمان"}
              </h2>
              <p className="text-sm text-[var(--color-text-secondary)]">
                {isEn
                  ? `Active sessions: ${sessions.length}. Manage your current session or sign out other devices.`
                  : `الجلسات النشطة حاليًا: ${sessions.length}. يمكنك تسجيل الخروج من هذا الجهاز أو إنهاء الجلسات الأخرى.`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {sessions.some((s) => !s.isCurrent) && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleTerminateOtherSessions}
                  disabled={terminatingOthers}
                >
                  {terminatingOthers
                    ? isEn
                      ? "Ending..."
                      : "جارٍ الإنهاء..."
                    : isEn
                      ? "Sign Out Other Devices"
                      : "إنهاء الجلسات الأخرى"}
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={handleLogout}
                className="gap-2 border-red-500/40 text-red-500 hover:bg-red-500/10"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>{isEn ? "Sign Out" : "تسجيل الخروج"}</span>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

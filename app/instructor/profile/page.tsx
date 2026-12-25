"use client";

import * as React from "react";
import Link from "next/link";
import { Mail, Phone, ShieldCheck, User as UserIcon } from "lucide-react";
import { PageHeader } from "@/components/layout";
import { InstructorBackButton } from "@/components/instructor/instructor-back-button";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Skeleton,
} from "@/components/ui";
import { useAuth } from "@/context/auth-context";
import { useLanguage } from "@/context/language-context";

export default function InstructorProfilePage() {
  const { user, loading } = useAuth();
  const { locale } = useLanguage();
  const isEn = locale === "en";
  const [avatarError, setAvatarError] = React.useState(false);

  React.useEffect(() => {
    setAvatarError(false);
  }, [user?.profileImageUrl]);

  const displayName = user?.name || user?.username || "";
  const initials = displayName
    ? displayName
        .split(/\s+/)
        .slice(0, 2)
        .map((p: string) => p[0])
        .join("")
        .toUpperCase()
    : "؟";

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEn ? "Instructor Profile" : "الملف الشخصي"}
        description={
          isEn
            ? "View your verified account details and professional instructor information."
            : "استعرض بيانات حسابك الموثق ومعلوماتك المهنية كمدرب في المنصة."
        }
        breadcrumbItems={[
          { label: isEn ? "Instructor" : "لوحة المدرب", href: "/instructor" },
          { label: isEn ? "Profile" : "الملف الشخصي" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <InstructorBackButton fallbackHref="/instructor" />
            <Button asChild variant="outline" size="sm">
              <Link href="/instructor/settings">
                {isEn ? "Account Settings" : "إعدادات الحساب"}
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/instructor/profile/edit">
                {isEn ? "Edit Profile" : "تعديل الملف الشخصي"}
              </Link>
            </Button>
          </div>
        }
      />

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      ) : (
        <>
          {/* Avatar & Identity Card */}
          <Card>
            <CardContent className="flex flex-col justify-between gap-5 p-6 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                {user?.profileImageUrl && !avatarError ? (
                  <img
                    src={user.profileImageUrl}
                    alt={displayName || (isEn ? "Instructor" : "المدرب")}
                    onError={() => setAvatarError(true)}
                    className="h-20 w-20 shrink-0 rounded-full border border-[var(--color-border)] object-cover"
                  />
                ) : (
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-primary)]/10 text-2xl font-bold text-[var(--color-primary)]">
                    {initials || <UserIcon className="h-8 w-8" />}
                  </div>
                )}
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-bold text-[var(--color-text)]">
                      {displayName || (isEn ? "Instructor" : "المدرب")}
                    </h2>
                    <Badge variant="success" className="gap-1">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isEn ? "Instructor" : "مدرب معتمد"}</span>
                    </Badge>
                  </div>
                  <p className="text-sm text-[var(--color-text-secondary)]">
                    @{user?.username || "—"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Personal Info Read-Only Form matching Stitch layout */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {isEn ? "Personal & Account Information" : "البيانات الشخصية والحساب"}
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[var(--color-text-secondary)]">
                  {isEn ? "Full Name" : "الاسم الكامل"}
                </label>
                <Input value={user?.name || "—"} readOnly />
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-sm font-medium text-[var(--color-text-secondary)]">
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isEn ? "Email Address" : "البريد الإلكتروني"}</span>
                </label>
                <Input value={user?.email || "—"} dir="ltr" readOnly />
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-sm font-medium text-[var(--color-text-secondary)]">
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isEn ? "Phone Number" : "رقم الهاتف"}</span>
                </label>
                <Input value={user?.phoneNumber || "—"} dir="ltr" readOnly />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[var(--color-text-secondary)]">
                  {isEn ? "Username" : "اسم المستخدم"}
                </label>
                <Input value={user?.username || "—"} dir="ltr" readOnly />
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

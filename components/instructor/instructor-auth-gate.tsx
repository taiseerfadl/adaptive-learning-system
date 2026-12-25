"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { Skeleton } from "@/components/ui";
import { useAuth } from "@/context/auth-context";
import { useLanguage } from "@/context/language-context";

export function InstructorAuthGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const { locale } = useLanguage();
  const router = useRouter();
  const pathname = usePathname();
  const isEn = locale === "en";

  const isInstructor =
    user !== null && String(user.role).toUpperCase() === "INSTRUCTOR";

  React.useEffect(() => {
    if (!loading && !user) {
      const target = pathname
        ? `/auth/login?from=${encodeURIComponent(pathname)}`
        : "/auth/login";
      router.replace(target);
    }
  }, [loading, user, pathname, router]);

  if (loading || !user) {
    return (
      <div className="space-y-6 py-4" aria-busy="true">
        <Skeleton className="h-10 w-1/3" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 w-full rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    );
  }

  if (!isInstructor) {
    return (
      <div className="mx-auto mt-12 max-w-md rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-center">
        <ShieldAlert className="mx-auto mb-3 h-8 w-8 text-red-500" />
        <h2 className="text-base font-semibold text-[var(--color-text)]">
          {isEn ? "Instructor Access Required" : "صلاحية غير كافية"}
        </h2>
        <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
          {isEn
            ? "This section is restricted to instructor accounts only."
            : "هذا القسم مخصص لحسابات المدربين فقط."}
        </p>
      </div>
    );
  }

  return <>{children}</>;
}

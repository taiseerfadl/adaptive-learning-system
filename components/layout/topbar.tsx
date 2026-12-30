"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { SearchInput, Separator } from "@/components/ui";
import { MobileNav } from "./mobile-nav";
import { NotificationsDropdown } from "./notifications-dropdown";
import { LanguageSwitcher } from "./language-switcher";
import { ThemeToggle } from "./theme-toggle";
import { UserNav } from "./user-nav";
import { useAuth } from "@/context/auth-context";
import { useLanguage } from "@/context/language-context";

interface TopbarProps {
  /** نص بديل يظهر بدل حقل البحث، مثل عنوان الصفحة الحالية على الجوال */
  onSearch?: (query: string) => void;
}

/**
 * Topbar — الشريط العلوي الثابت لواجهة لوحة التحكم، يعمل جنبًا إلى جنب مع
 * Sidebar (للشاشات الكبيرة) و MobileNav (للجوال) داخل تخطيطات الأدوار ضمن مجلد app.
 */
function Topbar({ onSearch }: TopbarProps) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();
  const [query, setQuery] = React.useState("");

  function handleSearch(value: string) {
    setQuery(value);
    onSearch?.(value);
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim() || !user) return;
    const destination =
      user.accountType === "student"
        ? "/student/courses"
        : user.accountType === "trainer"
          ? "/instructor/my-courses"
          : user.accountType === "institution"
            ? "/institution/courses"
            : "/admin/users";
    router.push(`${destination}?q=${encodeURIComponent(query.trim())}`);
  }

  return (
    <div className="sticky top-0 z-30 bg-[var(--color-bg)]/85 px-3 pt-3 pb-1 backdrop-blur-md sm:px-4 lg:px-5">
      <header className="flex h-16 items-center gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 shadow-[var(--shadow-sm)] sm:px-5">
        {user && <MobileNav accountType={user.accountType} />}

        <form
          onSubmit={handleSearchSubmit}
          className="hidden max-w-md flex-1 sm:block"
        >
          <SearchInput
            value={query}
            onChange={handleSearch}
            placeholder={t("common.searchPlaceholder", undefined, "ابحث عن دورة، طالب، أو شهادة...")}
            className="[&_input]:bg-[var(--color-bg-soft)] [&_input]:border-[var(--color-border)]"
          />
        </form>

        <div className="ms-auto flex items-center gap-2">
          <ThemeToggle />
          <LanguageSwitcher />
          <NotificationsDropdown />
          <Separator orientation="vertical" className="mx-1 h-5" />
          <UserNav />
        </div>
      </header>
    </div>
  );
}

export { Topbar };

"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui";
import { useLanguage } from "@/context/language-context";
import { cn } from "@/lib/utils";

export interface InstructorBackButtonProps {
  fallbackHref: string;
  labelAr?: string;
  labelEn?: string;
  className?: string;
}

export function InstructorBackButton({
  fallbackHref,
  labelAr = "رجوع",
  labelEn = "Back",
  className,
}: InstructorBackButtonProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { locale, isRTL } = useLanguage();
  const isEn = locale === "en";
  const BackArrow = isRTL ? ArrowRight : ArrowLeft;

  function handleBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      const ref = document.referrer;
      if (ref) {
        try {
          const refUrl = new URL(ref);
          if (
            refUrl.origin === window.location.origin &&
            refUrl.pathname.startsWith("/instructor") &&
            refUrl.pathname !== pathname
          ) {
            router.back();
            return;
          }
        } catch {
          // Invalid referrer URL: fall back to parent section
        }
      }
    }
    router.push(fallbackHref);
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handleBack}
      className={cn("gap-1.5", className)}
    >
      <BackArrow className="h-4 w-4" aria-hidden="true" />
      <span>{isEn ? labelEn : labelAr}</span>
    </Button>
  );
}

import type { ReactNode } from "react";
import { Sidebar, Topbar } from "@/components/layout";
import { InstructorAuthGate } from "@/components/instructor/instructor-auth-gate";

export default function InstructorLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-[var(--color-bg)] text-[var(--color-text)]">
      <Sidebar accountType="trainer" />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="min-w-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1600px]">
            <InstructorAuthGate>{children}</InstructorAuthGate>
          </div>
        </main>
      </div>
    </div>
  );
}

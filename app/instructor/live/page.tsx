"use client";

import { useAuth } from "@/hooks/use-auth";
import { LiveListView } from "@/components/live/live-list-view";
import { Loader2 } from "lucide-react";

export default function InstructorLiveListPage() {
  const { user, loading } = useAuth();

  if (loading || !user) {
    return (
      <div className="flex h-96 w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="w-full">
      <LiveListView
        currentUserId={user.id}
        currentUserRole="INSTRUCTOR"
        basePath="/instructor/live"
      />
    </div>
  );
}

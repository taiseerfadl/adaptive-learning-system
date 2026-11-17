"use client";

import { useAuth } from "@/hooks/use-auth";
import { LiveRoomView } from "@/components/live/live-room-view";
import { Loader2 } from "lucide-react";
import { use } from "react";

export default function InstructorLiveSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = use(params);
  const { user, loading } = useAuth();

  if (loading || !user) {
    return (
      <div className="flex h-96 w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const parsedSessionId = parseInt(sessionId, 10);

  return (
    <div className="w-full">
      <LiveRoomView
        sessionId={parsedSessionId}
        currentUserId={user.id}
        currentUserRole="INSTRUCTOR"
        baseRolePath="instructor"
      />
    </div>
  );
}

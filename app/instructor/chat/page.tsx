"use client";

import { useAuth } from "@/hooks/use-auth";
import { ChatView } from "@/components/chat/chat-view";
import { Loader2 } from "lucide-react";

export default function InstructorChatPage() {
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
      <ChatView currentUserId={user.id} baseRolePath="instructor" />
    </div>
  );
}

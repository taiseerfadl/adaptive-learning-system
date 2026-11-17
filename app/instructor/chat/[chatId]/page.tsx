"use client";

import { useAuth } from "@/hooks/use-auth";
import { ChatView } from "@/components/chat/chat-view";
import { Loader2 } from "lucide-react";
import { use } from "react";

export default function InstructorChatConversationPage({
  params,
}: {
  params: Promise<{ chatId: string }>;
}) {
  const { chatId } = use(params);
  const { user, loading } = useAuth();

  if (loading || !user) {
    return (
      <div className="flex h-96 w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const conversationId = parseInt(chatId, 10);

  return (
    <div className="w-full">
      <ChatView
        currentUserId={user.id}
        initialConversationId={isNaN(conversationId) ? null : conversationId}
        baseRolePath="instructor"
      />
    </div>
  );
}

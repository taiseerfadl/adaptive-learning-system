import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/authorization";
import { markConversationAsRead } from "@/lib/chat/conversation-manager";
import { markAsReadSchema } from "@/lib/validators/chat-schema";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const auth = await requireAuth();
    const body = await req.json();
    const parsed = markAsReadSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message },
        { status: 400 }
      );
    }

    await markConversationAsRead(parsed.data.conversationId, auth.user.id);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    const status = err.message === "AUTHENTICATION_REQUIRED" ? 401 : 500;
    return NextResponse.json({ success: false, error: err.message }, { status });
  }
}

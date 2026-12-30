import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/authorization";
import {
  getUserConversations,
  getOrCreateDirectConversation,
} from "@/lib/chat/conversation-manager";
import { createConversationSchema } from "@/lib/validators/chat-schema";

export const runtime = "nodejs";

export async function GET() {
  try {
    const auth = await requireAuth();
    const conversations = await getUserConversations(auth.user.id);
    return NextResponse.json({ success: true, conversations });
  } catch (err: any) {
    const status = err.message === "AUTHENTICATION_REQUIRED" ? 401 : 500;
    return NextResponse.json({ success: false, error: err.message }, { status });
  }
}

export async function POST(req: Request) {
  try {
    const auth = await requireAuth();
    const body = await req.json();
    const parsed = createConversationSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message },
        { status: 400 }
      );
    }

    const result = await getOrCreateDirectConversation(
      auth.user.id,
      parsed.data.recipientId,
      parsed.data.courseId
    );

    return NextResponse.json({ success: true, conversationId: result.id, isNew: result.isNew });
  } catch (err: any) {
    const status = err.message === "AUTHENTICATION_REQUIRED" ? 401 : 400;
    return NextResponse.json({ success: false, error: err.message }, { status });
  }
}

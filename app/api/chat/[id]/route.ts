import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/authorization";
import { getConversationMessages } from "@/lib/chat/conversation-manager";

export const runtime = "nodejs";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth();
    const resolvedParams = await params;
    const conversationId = parseInt(resolvedParams.id, 10);

    if (isNaN(conversationId)) {
      return NextResponse.json({ success: false, error: "معرف محادثة غير صالح" }, { status: 400 });
    }

    const messages = await getConversationMessages(conversationId, auth.user.id);
    return NextResponse.json({ success: true, messages });
  } catch (err: any) {
    const status = err.message.startsWith("FORBIDDEN") ? 403 : err.message === "AUTHENTICATION_REQUIRED" ? 401 : 500;
    return NextResponse.json({ success: false, error: err.message }, { status });
  }
}

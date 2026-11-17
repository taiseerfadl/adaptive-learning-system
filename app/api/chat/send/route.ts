import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/authorization";
import { sendMessage } from "@/lib/chat/conversation-manager";
import { sendMessageSchema } from "@/lib/validators/chat-schema";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const auth = await requireAuth();
    const body = await req.json();
    const parsed = sendMessageSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message },
        { status: 400 }
      );
    }

    const message = await sendMessage(auth.user.id, parsed.data);
    return NextResponse.json({ success: true, message });
  } catch (err: any) {
    const status = err.message.startsWith("FORBIDDEN") ? 403 : err.message === "AUTHENTICATION_REQUIRED" ? 401 : 400;
    return NextResponse.json({ success: false, error: err.message }, { status });
  }
}

import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/authorization";
import { getEligibleUsersForChat } from "@/lib/chat/conversation-manager";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const auth = await requireAuth();
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("query") || "";

    const users = await getEligibleUsersForChat(auth.user.id, query);
    return NextResponse.json({ success: true, users });
  } catch (err: any) {
    const status = err.message === "AUTHENTICATION_REQUIRED" ? 401 : 500;
    return NextResponse.json({ success: false, error: err.message }, { status });
  }
}

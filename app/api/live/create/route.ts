import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/authorization";
import { createLiveSession } from "@/lib/live/live-service";
import { createLiveSessionSchema } from "@/lib/validators/live-schema";
import { Role } from "@/generated/prisma/client";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const auth = await requireRole(Role.INSTRUCTOR as any, Role.ADMIN as any);
    const body = await req.json();
    const parsed = createLiveSessionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message },
        { status: 400 }
      );
    }

    const session = await createLiveSession(auth.user.id, parsed.data);
    return NextResponse.json({ success: true, session });
  } catch (err: any) {
    const status = err.message.startsWith("FORBIDDEN") ? 403 : err.message === "AUTHENTICATION_REQUIRED" ? 401 : 400;
    return NextResponse.json({ success: false, error: err.message }, { status });
  }
}

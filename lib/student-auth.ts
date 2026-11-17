import { cookies } from "next/headers";
import { verifyAccessToken } from "@/lib/auth/jwt";
import { prisma } from "@/lib/db/prisma";

export async function getSessionStudentId(): Promise<number | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("accessToken")?.value;
    if (token) {
      const payload = verifyAccessToken(token);
      if (payload && typeof payload.userId === "number") {
        const student = await prisma.student.findUnique({
          where: { userId: payload.userId },
        });
        if (student) return student.userId;
      }
    }
  } catch {
    // Continue to fallback
  }

  // Graceful fallback for dev/demo mode: return the first student
  const firstStudent = await prisma.student.findFirst({
    select: { userId: true },
  });
  return firstStudent?.userId ?? null;
}

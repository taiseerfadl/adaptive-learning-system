import { cookies, headers } from "next/headers";
import { verifyAccessToken } from "@/lib/auth/jwt";
import { prisma } from "@/lib/db/prisma";

export async function getSessionStudentId(allowDemoFallback = false): Promise<number | null> {
  try {
    const cookieStore = await cookies();
    let token = cookieStore.get("accessToken")?.value;
    if (!token) {
      const headerStore = await headers();
      const authHeader = headerStore.get("authorization");
      if (authHeader?.startsWith("Bearer ")) {
        token = authHeader.slice(7).trim();
      }
    }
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
    // Invalid or expired token
  }

  if (allowDemoFallback) {
    const firstStudent = await prisma.student.findFirst({
      select: { userId: true },
    });
    return firstStudent?.userId ?? null;
  }

  return null;
}

export async function getSessionInstructorId(): Promise<number | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("accessToken")?.value;
    if (token) {
      const payload = verifyAccessToken(token);
      if (payload && typeof payload.userId === "number") {
        const instructor = await prisma.instructor.findUnique({
          where: { userId: payload.userId },
        });
        if (instructor) return instructor.userId;
      }
    }
  } catch {
    // Invalid or expired token
  }
  return null;
}

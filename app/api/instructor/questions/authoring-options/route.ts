import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import {
  ForbiddenError,
  NotFoundError,
} from "@/lib/question-bank/errors";
import {
  handleQuestionBankError,
  requireQuestionBankActor,
} from "@/lib/question-bank/http";
import type { Actor } from "@/types/question-bank";

export const runtime = "nodejs";

// ============================================================================
// Owner-type resolution — mirrors resolveEffectiveOwnerId in the service,
// but also returns enough context to build the correct WHERE clause without
// using OR (which could collide across owner types).
// ============================================================================

type OwnerInfo =
  | { kind: "institution"; institutionId: number }
  | { kind: "instructor_institutional"; institutionId: number }
  | { kind: "instructor_independent"; instructorUserId: number };

async function resolveOwnerInfo(actor: Actor): Promise<OwnerInfo> {
  const { userId, role } = actor;

  if (role === "INSTITUTION") {
    const institution = await prisma.institution.findUnique({
      where: { userId },
      select: { userId: true },
    });
    if (!institution) {
      throw new ForbiddenError("حساب المؤسسة غير موجود أو غير مفعّل");
    }
    return { kind: "institution", institutionId: institution.userId };
  }

  if (role === "INSTRUCTOR") {
    const instructor = await prisma.instructor.findUnique({
      where: { userId },
      select: { userId: true, institutionId: true },
    });
    if (!instructor) {
      throw new ForbiddenError("حساب المدرب غير موجود أو غير مفعّل");
    }
    if (instructor.institutionId !== null) {
      // Institutional instructor — courses belong to the institution
      return {
        kind: "instructor_institutional",
        institutionId: instructor.institutionId,
      };
    }
    // Independent instructor — courses belong to this instructor directly
    return { kind: "instructor_independent", instructorUserId: instructor.userId };
  }

  throw new ForbiddenError("هذا الدور غير مصرح له بإدارة بنك الأسئلة");
}

// ============================================================================
// GET /api/instructor/questions/authoring-options
// Returns the owner's courses and each course's concepts.
// ============================================================================

export async function GET(request: Request) {
  try {
    const actor = await requireQuestionBankActor();
    const ownerInfo = await resolveOwnerInfo(actor);

    // Build a precise WHERE clause per owner kind — no OR across owner types
    let where: { institution_id: number; instructor_id?: undefined }
              | { instructor_id: number; institution_id: null };

    if (
      ownerInfo.kind === "institution" ||
      ownerInfo.kind === "instructor_institutional"
    ) {
      where = { institution_id: ownerInfo.institutionId };
    } else {
      where = {
        instructor_id: ownerInfo.instructorUserId,
        institution_id: null,
      };
    }

    const courses = await prisma.course.findMany({
      where,
      select: {
        id: true,
        title: true,
        concepts: {
          select: { id: true, name: true },
          orderBy: { id: "asc" },
        },
      },
      orderBy: { id: "asc" },
    });

    const data = courses.map((c) => ({
      courseId: c.id,
      title: c.title,
      concepts: c.concepts.map((cn) => ({
        conceptId: cn.id,
        name: cn.name,
      })),
    }));

    return NextResponse.json(
      { success: true, data: { courses: data } },
      { status: 200 },
    );
  } catch (error) {
    return handleQuestionBankError(error);
  }
}

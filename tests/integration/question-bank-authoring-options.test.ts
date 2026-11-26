/** @jest-environment node */

// Safety guard: refuse to run against any database other than adaptive_learning
const dbName = process.env.DATABASE_NAME;
const dbUrl = process.env.DATABASE_URL ?? "";
let parsedUrlDb = "";
try {
  parsedUrlDb = new URL(dbUrl).pathname.replace(/^\/+/, "");
} catch {
  parsedUrlDb = "";
}
if (dbName !== "adaptive_learning" || parsedUrlDb !== "adaptive_learning") {
  throw new Error(
    `Refusing to run integration tests: target database must be 'adaptive_learning' (got DATABASE_NAME='${dbName ?? ""}', URL db='${parsedUrlDb}')`,
  );
}

let mockAccessToken: string | undefined;
jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "accessToken" && mockAccessToken
        ? { value: mockAccessToken }
        : undefined,
  }),
}));

import { randomUUID } from "crypto";
import { hashToken } from "@/lib/auth/hash";
import { generateAccessToken } from "@/lib/auth/jwt";
import { prisma } from "@/lib/db/prisma";
import { GET as authoringOptionsHandler } from "@/app/api/instructor/questions/authoring-options/route";

const PREFIX = "__qbtest_ao__";
const BASE_URL = "http://localhost:3000";

function makeRequest(path: string): Request {
  return new Request(`${BASE_URL}${path}`, {
    method: "GET",
    headers: { host: "localhost:3000" },
  });
}

describe("authoring-options route integration (adaptive_learning)", () => {
  // Institutions
  let inst1UserId: number;
  let inst2UserId: number;
  // Instructors
  let indepInstructorUserId: number;   // independent — has own courses
  let instInstructorUserId: number;    // institutional under inst1
  // Conflict user: an independent instructor whose userId happens to equal
  // some other institution's userId (created last so the id is predictably
  // different, but we'll set up the collision scenario via data)
  let studentUserId: number;

  let inst1Token: string;
  let inst2Token: string;
  let indepInstructorToken: string;
  let instInstructorToken: string;
  let studentToken: string;

  // Courses
  let inst1CourseId: number;
  let inst1Concept1Id: number;
  let inst1Concept2Id: number;
  let inst2CourseId: number;
  let indepCourseId: number;
  let indepConceptId: number;

  const createdSessionIds: string[] = [];
  const createdConceptIds: number[] = [];
  const createdCourseIds: number[] = [];

  async function createSessionToken(
    userId: number,
    role: "INSTITUTION" | "INSTRUCTOR" | "STUDENT",
  ): Promise<string> {
    const sessionId = randomUUID();
    createdSessionIds.push(sessionId);
    await prisma.session.create({
      data: {
        id: sessionId,
        userId,
        refreshTokenHash: hashToken(`${PREFIX}_${sessionId}`),
        expiresAt: new Date(Date.now() + 3600_000),
      },
    });
    return generateAccessToken(userId, role, sessionId);
  }

  beforeAll(async () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;

    // Institution 1
    const inst1 = await prisma.user.create({
      data: {
        name: `${PREFIX} Inst1`,
        username: `${PREFIX}inst1_${suffix}`,
        passwordHash: "hash",
        role: "INSTITUTION",
        emailVerified: true,
        institution: { create: { contactPersonName: `${PREFIX} C1` } },
      },
    });
    inst1UserId = inst1.id;

    // Institution 2
    const inst2 = await prisma.user.create({
      data: {
        name: `${PREFIX} Inst2`,
        username: `${PREFIX}inst2_${suffix}`,
        passwordHash: "hash",
        role: "INSTITUTION",
        emailVerified: true,
        institution: { create: { contactPersonName: `${PREFIX} C2` } },
      },
    });
    inst2UserId = inst2.id;

    // Independent instructor
    const indepInstr = await prisma.user.create({
      data: {
        name: `${PREFIX} Indep`,
        username: `${PREFIX}indep_${suffix}`,
        passwordHash: "hash",
        role: "INSTRUCTOR",
        emailVerified: true,
        instructor: { create: { instructorType: "INDEPENDENT" } },
      },
    });
    indepInstructorUserId = indepInstr.id;

    // Institutional instructor (under inst1)
    const instInstr = await prisma.user.create({
      data: {
        name: `${PREFIX} InstInstr`,
        username: `${PREFIX}instinstr_${suffix}`,
        passwordHash: "hash",
        role: "INSTRUCTOR",
        emailVerified: true,
        instructor: {
          create: { instructorType: "INSTITUTIONAL", institutionId: inst1UserId },
        },
      },
    });
    instInstructorUserId = instInstr.id;

    // Student
    const student = await prisma.user.create({
      data: {
        name: `${PREFIX} Student`,
        username: `${PREFIX}student_${suffix}`,
        passwordHash: "hash",
        role: "STUDENT",
        emailVerified: true,
        student: { create: {} },
      },
    });
    studentUserId = student.id;

    // Session tokens
    inst1Token = await createSessionToken(inst1UserId, "INSTITUTION");
    inst2Token = await createSessionToken(inst2UserId, "INSTITUTION");
    indepInstructorToken = await createSessionToken(indepInstructorUserId, "INSTRUCTOR");
    instInstructorToken = await createSessionToken(instInstructorUserId, "INSTRUCTOR");
    studentToken = await createSessionToken(studentUserId, "STUDENT");

    // ── Courses & concepts ──────────────────────────────────────────────────

    // inst1 course
    const inst1Course = await prisma.course.create({
      data: { institution_id: inst1UserId, title: `${PREFIX} Inst1 Course` },
    });
    inst1CourseId = inst1Course.id;
    createdCourseIds.push(inst1CourseId);

    inst1Concept1Id = (
      await prisma.concept.create({
        data: {
          course_id: inst1CourseId,
          name: `${PREFIX} C1 Concept1`,
          code: `AO_C1A_${suffix}`,
        },
      })
    ).id;
    createdConceptIds.push(inst1Concept1Id);

    inst1Concept2Id = (
      await prisma.concept.create({
        data: {
          course_id: inst1CourseId,
          name: `${PREFIX} C1 Concept2`,
          code: `AO_C1B_${suffix}`,
        },
      })
    ).id;
    createdConceptIds.push(inst1Concept2Id);

    // inst2 course (must NOT be visible to inst1 or indep instructor)
    const inst2Course = await prisma.course.create({
      data: { institution_id: inst2UserId, title: `${PREFIX} Inst2 Course` },
    });
    inst2CourseId = inst2Course.id;
    createdCourseIds.push(inst2CourseId);

    // Independent instructor course (institution_id=null)
    const indepCourse = await prisma.course.create({
      data: {
        instructor_id: indepInstructorUserId,
        // institution_id omitted → null
        title: `${PREFIX} Indep Course`,
      },
    });
    indepCourseId = indepCourse.id;
    createdCourseIds.push(indepCourseId);

    indepConceptId = (
      await prisma.concept.create({
        data: {
          course_id: indepCourseId,
          name: `${PREFIX} Indep Concept`,
          code: `AO_IND_${suffix}`,
        },
      })
    ).id;
    createdConceptIds.push(indepConceptId);
  });

  afterAll(async () => {
    try {
      if (createdConceptIds.length > 0) {
        await prisma.concept.deleteMany({
          where: { id: { in: createdConceptIds } },
        });
      }
      if (createdCourseIds.length > 0) {
        await prisma.course.deleteMany({
          where: { id: { in: createdCourseIds } },
        });
      }
      if (createdSessionIds.length > 0) {
        await prisma.session.deleteMany({
          where: { id: { in: createdSessionIds } },
        });
      }
      await prisma.user.deleteMany({
        where: {
          id: {
            in: [
              inst1UserId,
              inst2UserId,
              indepInstructorUserId,
              instInstructorUserId,
              studentUserId,
            ].filter(Boolean),
          },
        },
      });
    } catch {
      // best-effort cleanup
    }
  });

  // ── 1. Unauthenticated → 401 ───────────────────────────────────────────────
  it("returns 401 when no token", async () => {
    mockAccessToken = undefined;
    const res = await authoringOptionsHandler(
      makeRequest("/api/instructor/questions/authoring-options"),
    );
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.success).toBe(false);
  });

  // ── 2. Student → 403 ──────────────────────────────────────────────────────
  it("returns 403 for student role", async () => {
    mockAccessToken = studentToken;
    const res = await authoringOptionsHandler(
      makeRequest("/api/instructor/questions/authoring-options"),
    );
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.success).toBe(false);
  });

  // ── 3. Institution 1 sees its own courses & concepts ─────────────────────
  it("returns institution1 courses and concepts, not others", async () => {
    mockAccessToken = inst1Token;
    const res = await authoringOptionsHandler(
      makeRequest("/api/instructor/questions/authoring-options"),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);

    const { courses } = body.data as {
      courses: { courseId: number; title: string; concepts: { conceptId: number; name: string }[] }[];
    };

    // Should include inst1's course
    const c1 = courses.find((c) => c.courseId === inst1CourseId);
    expect(c1).toBeDefined();
    expect(c1!.concepts.map((cn) => cn.conceptId)).toEqual(
      expect.arrayContaining([inst1Concept1Id, inst1Concept2Id]),
    );

    // Should NOT include inst2 or indep instructor courses
    expect(courses.find((c) => c.courseId === inst2CourseId)).toBeUndefined();
    expect(courses.find((c) => c.courseId === indepCourseId)).toBeUndefined();

    // Response keys limited to courseId, title, concepts(conceptId, name)
    if (c1) {
      expect(Object.keys(c1).sort()).toEqual(["concepts", "courseId", "title"].sort());
      if (c1.concepts.length > 0) {
        expect(Object.keys(c1.concepts[0]!).sort()).toEqual(["conceptId", "name"].sort());
      }
    }
  });

  // ── 4. Institution 2 sees only its own courses ────────────────────────────
  it("returns institution2 courses only", async () => {
    mockAccessToken = inst2Token;
    const res = await authoringOptionsHandler(
      makeRequest("/api/instructor/questions/authoring-options"),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    const { courses } = body.data as { courses: { courseId: number }[] };

    expect(courses.find((c) => c.courseId === inst2CourseId)).toBeDefined();
    expect(courses.find((c) => c.courseId === inst1CourseId)).toBeUndefined();
    expect(courses.find((c) => c.courseId === indepCourseId)).toBeUndefined();
  });

  // ── 5. Institutional instructor sees its institution's courses ────────────
  it("institutional instructor sees inst1 courses (not indep or inst2)", async () => {
    mockAccessToken = instInstructorToken;
    const res = await authoringOptionsHandler(
      makeRequest("/api/instructor/questions/authoring-options"),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    const { courses } = body.data as { courses: { courseId: number }[] };

    // The institutional instructor resolves to inst1UserId via institutionId
    expect(courses.find((c) => c.courseId === inst1CourseId)).toBeDefined();
    expect(courses.find((c) => c.courseId === inst2CourseId)).toBeUndefined();
    expect(courses.find((c) => c.courseId === indepCourseId)).toBeUndefined();
  });

  // ── 6. Independent instructor sees only its own courses ───────────────────
  it("independent instructor sees its own courses (not institution courses)", async () => {
    mockAccessToken = indepInstructorToken;
    const res = await authoringOptionsHandler(
      makeRequest("/api/instructor/questions/authoring-options"),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    const { courses } = body.data as {
      courses: { courseId: number; concepts: { conceptId: number; name: string }[] }[];
    };

    const indepC = courses.find((c) => c.courseId === indepCourseId);
    expect(indepC).toBeDefined();
    expect(indepC!.concepts.find((cn) => cn.conceptId === indepConceptId)).toBeDefined();

    // Must NOT see institution courses even if their institution_id happens
    // to numerically equal this instructor's userId (collision scenario is
    // prevented by using instructor_id + institution_id IS NULL)
    expect(courses.find((c) => c.courseId === inst1CourseId)).toBeUndefined();
    expect(courses.find((c) => c.courseId === inst2CourseId)).toBeUndefined();
  });

  // ── 7. Collision guard: a course whose institution_id = indepInstructorUserId
  //       must NOT be visible to that instructor when querying as independent ─
  it("does not expose a course with institution_id matching indep instructor userId", async () => {
    // Create a course owned by institution whose userId === indepInstructorUserId
    // is impossible because indepInstructorUserId is INSTRUCTOR role, not INSTITUTION.
    // Instead we verify the WHERE clause is correct by checking:
    // indep instructor only sees courses where instructor_id = userId AND institution_id IS NULL.
    // We already created inst1Course with institution_id=inst1UserId and inst2Course with
    // institution_id=inst2UserId — neither should appear for the indep instructor regardless
    // of numeric id coincidences.
    mockAccessToken = indepInstructorToken;
    const res = await authoringOptionsHandler(
      makeRequest("/api/instructor/questions/authoring-options"),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    const { courses } = body.data as { courses: { courseId: number }[] };

    // The indep instructor must only see indepCourseId
    const visibleIds = courses.map((c) => c.courseId);
    expect(visibleIds).toContain(indepCourseId);
    expect(visibleIds).not.toContain(inst1CourseId);
    expect(visibleIds).not.toContain(inst2CourseId);

    // Additionally create a course with institution_id = indepInstructorUserId
    // to prove the OR-based approach would leak it but ours does not.
    const leakDecoy = await prisma.course.create({
      data: {
        // This sets institution_id to indepInstructorUserId — which does NOT
        // correspond to an actual Institution user, but numerically matches.
        institution_id: indepInstructorUserId,
        title: `${PREFIX} Decoy course`,
      },
    });
    try {
      const res2 = await authoringOptionsHandler(
        makeRequest("/api/instructor/questions/authoring-options"),
      );
      const body2 = await res2.json();
      const { courses: courses2 } = body2.data as { courses: { courseId: number }[] };
      // Decoy course must NOT be visible (we query instructor_id=X AND institution_id IS NULL)
      expect(courses2.find((c) => c.courseId === leakDecoy.id)).toBeUndefined();
    } finally {
      await prisma.course.delete({ where: { id: leakDecoy.id } });
    }
  });
});

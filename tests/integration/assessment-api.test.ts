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
import { createQuestion } from "@/services/question-bank-service";
import {
  GET as listAssessmentsHandler,
  POST as createAssessmentHandler,
} from "@/app/api/instructor/assessments/route";
import {
  DELETE as deleteAssessmentHandler,
  GET as getAssessmentHandler,
  PATCH as patchAssessmentHandler,
} from "@/app/api/instructor/assessments/[id]/route";

const PREFIX = "__apitest__";
const BASE_URL = "http://localhost:3000";

function makeRequest(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    origin?: string;
  } = {},
): Request {
  const headers: Record<string, string> = {
    host: "localhost:3000",
  };
  if (options.origin !== undefined) {
    headers.origin = options.origin;
  }
  if (options.body !== undefined) {
    headers["content-type"] = "application/json";
  }

  return new Request(`${BASE_URL}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

describe("assessments API routes integration (adaptive_learning)", () => {
  let inst1UserId: number;
  let inst2UserId: number;
  let studentUserId: number;

  let inst1Token: string;
  let inst2Token: string;
  let studentToken: string;

  let course1Id: number;
  let concept1Id: number;
  let q1Id: number;
  let q2Id: number;

  const createdQuestionIds: number[] = [];
  const createdAssessmentIds: number[] = [];
  const createdSessionIds: string[] = [];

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

    inst1Token = await createSessionToken(inst1UserId, "INSTITUTION");
    inst2Token = await createSessionToken(inst2UserId, "INSTITUTION");
    studentToken = await createSessionToken(studentUserId, "STUDENT");

    const course1 = await prisma.course.create({
      data: { institution_id: inst1UserId, title: `${PREFIX} Course 1` },
    });
    course1Id = course1.id;

    concept1Id = (
      await prisma.concept.create({
        data: {
          course_id: course1Id,
          name: `${PREFIX} Concept 1`,
          code: `API_AS_C1_${suffix}`,
        },
      })
    ).id;

    const inst1Actor = { userId: inst1UserId, role: "INSTITUTION" as const };
    const q1 = await createQuestion(inst1Actor, {
      type: "true_false",
      difficulty: "easy",
      prompt: `${PREFIX} Q1`,
      displayData: {},
      answerKey: { correct: true },
      concepts: [{ conceptId: concept1Id, isPrimary: true }],
    });
    q1Id = q1.id;
    createdQuestionIds.push(q1Id);

    const q2 = await createQuestion(inst1Actor, {
      type: "true_false",
      difficulty: "easy",
      prompt: `${PREFIX} Q2`,
      displayData: {},
      answerKey: { correct: false },
      concepts: [{ conceptId: concept1Id, isPrimary: true }],
    });
    q2Id = q2.id;
    createdQuestionIds.push(q2Id);
  });

  afterAll(async () => {
    try {
      if (createdAssessmentIds.length > 0) {
        await prisma.assessmentAttempt.deleteMany({
          where: { assessment_id: { in: createdAssessmentIds } },
        });
        await prisma.assessmentQuestion.deleteMany({
          where: { assessment_id: { in: createdAssessmentIds } },
        });
        await prisma.assessmentRandomRule.deleteMany({
          where: { assessment_id: { in: createdAssessmentIds } },
        });
        await prisma.assessment.deleteMany({
          where: { id: { in: createdAssessmentIds } },
        });
      }
      if (createdQuestionIds.length > 0) {
        await prisma.question.updateMany({
          where: { id: { in: createdQuestionIds } },
          data: { current_version_id: null },
        });
        await prisma.questionConcept.deleteMany({
          where: { question_id: { in: createdQuestionIds } },
        });
        await prisma.questionVersion.deleteMany({
          where: { question_id: { in: createdQuestionIds } },
        });
        await prisma.question.deleteMany({
          where: { id: { in: createdQuestionIds } },
        });
      }
      if (concept1Id) {
        await prisma.concept.deleteMany({ where: { id: concept1Id } });
      }
      if (course1Id) {
        await prisma.course.deleteMany({ where: { id: course1Id } });
      }
      if (createdSessionIds.length > 0) {
        await prisma.session.deleteMany({
          where: { id: { in: createdSessionIds } },
        });
      }
      const userIds = [studentUserId, inst1UserId, inst2UserId].filter(
        Boolean,
      );
      if (userIds.length > 0) {
        await prisma.user.deleteMany({ where: { id: { in: userIds } } });
      }
    } catch {
      // best-effort cleanup
    } finally {
      await prisma.$disconnect();
    }
  });

  beforeEach(() => {
    mockAccessToken = undefined;
  });

  it("returns 401 when unauthenticated and 403 for STUDENT", async () => {
    const unauthRes = await listAssessmentsHandler(
      makeRequest("/api/instructor/assessments"),
    );
    expect(unauthRes.status).toBe(401);

    mockAccessToken = studentToken;
    const studentRes = await listAssessmentsHandler(
      makeRequest("/api/instructor/assessments"),
    );
    expect(studentRes.status).toBe(403);
  });

  it("rejects 16 randomRules with 400", async () => {
    mockAccessToken = inst1Token;
    const rules = Array.from({ length: 16 }, () => ({
      conceptId: concept1Id,
      questionCount: 1,
      pointsPerQuestion: 1,
    }));

    const res = await createAssessmentHandler(
      makeRequest("/api/instructor/assessments", {
        method: "POST",
        origin: BASE_URL,
        body: {
          courseId: course1Id,
          type: "exam",
          title: `${PREFIX} Too Many Rules`,
          selectionMode: "random",
          randomRules: rules,
        },
      }),
    );

    expect(res.status).toBe(400);
  });

  it("creates unpublished assessment (201), enforces isolation (404), rejects incomplete publish (400), locks after attempt (409), soft-deletes, and lists with filters", async () => {
    mockAccessToken = inst1Token;

    // 1. Create unpublished assessment (forged fields ignored)
    const createRes = await createAssessmentHandler(
      makeRequest("/api/instructor/assessments", {
        method: "POST",
        origin: BASE_URL,
        body: {
          ownerUserId: inst2UserId,
          userId: inst2UserId,
          role: "STUDENT",
          courseId: course1Id,
          type: "short_quiz",
          title: `${PREFIX} API Quiz`,
          selectionMode: "fixed",
          fixedQuestions: [],
        },
      }),
    );
    expect(createRes.status).toBe(201);
    const createdJson = await createRes.json();
    const assessmentId = createdJson.data.id as number;
    createdAssessmentIds.push(assessmentId);
    expect(createdJson.data.isPublished).toBe(false);

    // 2. Owner isolation -> 404 for inst2
    mockAccessToken = inst2Token;
    const foreignGet = await getAssessmentHandler(
      makeRequest(`/api/instructor/assessments/${assessmentId}`),
      { params: Promise.resolve({ id: String(assessmentId) }) },
    );
    expect(foreignGet.status).toBe(404);

    const foreignPatch = await patchAssessmentHandler(
      makeRequest(`/api/instructor/assessments/${assessmentId}`, {
        method: "PATCH",
        origin: BASE_URL,
        body: { title: "Hijack" },
      }),
      { params: Promise.resolve({ id: String(assessmentId) }) },
    );
    expect(foreignPatch.status).toBe(404);

    // 3. Incomplete publish (0 questions) -> 400
    mockAccessToken = inst1Token;
    const badPublishRes = await patchAssessmentHandler(
      makeRequest(`/api/instructor/assessments/${assessmentId}`, {
        method: "PATCH",
        origin: BASE_URL,
        body: { isPublished: true },
      }),
      { params: Promise.resolve({ id: String(assessmentId) }) },
    );
    expect(badPublishRes.status).toBe(400);

    // 4. Add question and publish -> 200
    const publishRes = await patchAssessmentHandler(
      makeRequest(`/api/instructor/assessments/${assessmentId}`, {
        method: "PATCH",
        origin: BASE_URL,
        body: {
          fixedQuestions: [{ questionId: q1Id, orderIndex: 1, points: 5 }],
          isPublished: true,
        },
      }),
      { params: Promise.resolve({ id: String(assessmentId) }) },
    );
    expect(publishRes.status).toBe(200);
    expect((await publishRes.json()).data.isPublished).toBe(true);

    // 5. Record attempt -> structural PATCH returns 409 CONFLICT
    await prisma.assessmentAttempt.create({
      data: {
        assessment_id: assessmentId,
        student_id: studentUserId,
        attempt_number: 1,
      },
    });

    const lockedPatchRes = await patchAssessmentHandler(
      makeRequest(`/api/instructor/assessments/${assessmentId}`, {
        method: "PATCH",
        origin: BASE_URL,
        body: {
          fixedQuestions: [{ questionId: q2Id, orderIndex: 1, points: 5 }],
        },
      }),
      { params: Promise.resolve({ id: String(assessmentId) }) },
    );
    expect(lockedPatchRes.status).toBe(409);

    // Unpublish first, then soft delete -> 200
    const unpublishRes = await patchAssessmentHandler(
      makeRequest(`/api/instructor/assessments/${assessmentId}`, {
        method: "PATCH",
        origin: BASE_URL,
        body: { isPublished: false },
      }),
      { params: Promise.resolve({ id: String(assessmentId) }) },
    );
    expect(unpublishRes.status).toBe(200);

    const delRes = await deleteAssessmentHandler(
      makeRequest(`/api/instructor/assessments/${assessmentId}`, {
        method: "DELETE",
        origin: BASE_URL,
      }),
      { params: Promise.resolve({ id: String(assessmentId) }) },
    );
    expect(delRes.status).toBe(200);

    // 6. List with filters & includeDeleted
    const defaultListRes = await listAssessmentsHandler(
      makeRequest(
        `/api/instructor/assessments?courseId=${course1Id}&type=short_quiz`,
      ),
    );
    expect(defaultListRes.status).toBe(200);
    const defaultListJson = await defaultListRes.json();
    expect(
      defaultListJson.data.items.map((i: { id: number }) => i.id),
    ).not.toContain(assessmentId);

    const archivedListRes = await listAssessmentsHandler(
      makeRequest(
        `/api/instructor/assessments?courseId=${course1Id}&type=short_quiz&includeDeleted=true`,
      ),
    );
    expect(archivedListRes.status).toBe(200);
    const archivedListJson = await archivedListRes.json();
    expect(
      archivedListJson.data.items.map((i: { id: number }) => i.id),
    ).toContain(assessmentId);
  });
});

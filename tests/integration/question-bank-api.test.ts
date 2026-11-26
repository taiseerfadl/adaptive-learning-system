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
import {
  GET as listQuestionsHandler,
  POST as createQuestionHandler,
} from "@/app/api/instructor/questions/route";
import {
  DELETE as deleteQuestionHandler,
  GET as getQuestionHandler,
  PATCH as patchQuestionHandler,
} from "@/app/api/instructor/questions/[id]/route";
import { POST as restoreQuestionHandler } from "@/app/api/instructor/questions/[id]/restore/route";

const PREFIX = "__qbtest_api__";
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

describe("question-bank API routes integration (adaptive_learning)", () => {
  let inst1UserId: number;
  let inst2UserId: number;
  let instInstructorUserId: number;
  let studentUserId: number;

  let inst1Token: string;
  let inst2Token: string;
  let instInstructorToken: string;
  let studentToken: string;

  let course1Id: number;
  let concept1Id: number;
  let concept2Id: number;

  const createdQuestionIds: number[] = [];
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
        name: `${PREFIX} Inst 1`,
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
        name: `${PREFIX} Inst 2`,
        username: `${PREFIX}inst2_${suffix}`,
        passwordHash: "hash",
        role: "INSTITUTION",
        emailVerified: true,
        institution: { create: { contactPersonName: `${PREFIX} C2` } },
      },
    });
    inst2UserId = inst2.id;

    const instInstructor = await prisma.user.create({
      data: {
        name: `${PREFIX} Inst Instructor`,
        username: `${PREFIX}inst_instr_${suffix}`,
        passwordHash: "hash",
        role: "INSTRUCTOR",
        emailVerified: true,
        instructor: {
          create: {
            instructorType: "INSTITUTIONAL",
            institutionId: inst1UserId,
          },
        },
      },
    });
    instInstructorUserId = instInstructor.id;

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
    instInstructorToken = await createSessionToken(
      instInstructorUserId,
      "INSTRUCTOR",
    );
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
          code: `API_C1_${suffix}`,
        },
      })
    ).id;

    concept2Id = (
      await prisma.concept.create({
        data: {
          course_id: course1Id,
          name: `${PREFIX} Concept 2`,
          code: `API_C2_${suffix}`,
        },
      })
    ).id;
  });

  afterAll(async () => {
    try {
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
      const conceptIds = [concept1Id, concept2Id].filter(Boolean);
      if (conceptIds.length > 0) {
        await prisma.concept.deleteMany({ where: { id: { in: conceptIds } } });
      }
      if (course1Id) {
        await prisma.course.deleteMany({ where: { id: course1Id } });
      }
      if (createdSessionIds.length > 0) {
        await prisma.session.deleteMany({
          where: { id: { in: createdSessionIds } },
        });
      }
      const userIds = [
        instInstructorUserId,
        studentUserId,
        inst1UserId,
        inst2UserId,
      ].filter(Boolean);
      if (userIds.length > 0) {
        await prisma.user.deleteMany({ where: { id: { in: userIds } } });
      }
    } finally {
      await prisma.$disconnect();
    }
  });

  beforeEach(() => {
    mockAccessToken = undefined;
  });

  describe("authentication, authorization & Origin protection", () => {
    it("returns 401 when unauthenticated", async () => {
      const res = await listQuestionsHandler(
        makeRequest("/api/instructor/questions"),
      );
      expect(res.status).toBe(401);
    });

    it("returns 403 when authenticated as STUDENT", async () => {
      mockAccessToken = studentToken;
      const res = await listQuestionsHandler(
        makeRequest("/api/instructor/questions"),
      );
      expect(res.status).toBe(403);
    });

    it("returns 403 on POST with foreign Origin header and creates no question", async () => {
      mockAccessToken = inst1Token;
      const beforeCount = await prisma.question.count();

      const res = await createQuestionHandler(
        makeRequest("/api/instructor/questions", {
          method: "POST",
          origin: "https://evil.example.com",
          body: {
            type: "true_false",
            difficulty: "easy",
            prompt: `${PREFIX} Should not be created`,
            displayData: {},
            answerKey: { correct: true },
            concepts: [{ conceptId: concept1Id, isPrimary: true }],
          },
        }),
      );

      expect(res.status).toBe(403);
      const afterCount = await prisma.question.count();
      expect(afterCount).toBe(beforeCount);
    });
  });

  describe("CRUD, forged body fields, validation & cross-tenant isolation", () => {
    it("creates a question (201), ignores forged top-level actor/owner fields, and verifies DB ownership", async () => {
      mockAccessToken = instInstructorToken;

      const res = await createQuestionHandler(
        makeRequest("/api/instructor/questions", {
          method: "POST",
          origin: BASE_URL,
          body: {
            // Forged top-level fields must be ignored
            ownerUserId: inst2UserId,
            createdByUserId: inst2UserId,
            userId: inst2UserId,
            role: "INSTITUTION",
            type: "multiple_choice",
            difficulty: "medium",
            bloomLevel: "apply",
            prompt: `${PREFIX} API Create Question`,
            displayData: {
              options: [
                { id: "1", label: "خيار 1" },
                { id: "2", label: "خيار 2" },
              ],
              shuffleable: true,
            },
            answerKey: { correctOptionId: "1" },
            concepts: [{ conceptId: concept1Id, isPrimary: true }],
          },
        }),
      );

      expect(res.status).toBe(201);
      const json = await res.json();
      expect(json.success).toBe(true);
      const createdId = json.data.id as number;
      createdQuestionIds.push(createdId);

      // Verify in DB that owner_user_id = inst1UserId (effective owner) and created_by_user_id = instInstructorUserId
      const dbQuestion = await prisma.question.findUnique({
        where: { id: createdId },
      });
      expect(dbQuestion?.owner_user_id).toBe(inst1UserId);
      expect(dbQuestion?.created_by_user_id).toBe(instInstructorUserId);
    });

    it("reads question for author (including answerKey), lists with filters & pagination, updates, soft-deletes, and restores", async () => {
      mockAccessToken = inst1Token;

      const createRes = await createQuestionHandler(
        makeRequest("/api/instructor/questions", {
          method: "POST",
          origin: BASE_URL,
          body: {
            type: "true_false",
            difficulty: "hard",
            bloomLevel: "analyze",
            prompt: `${PREFIX} FilterableQuestion`,
            displayData: {},
            answerKey: { correct: true },
            concepts: [{ conceptId: concept2Id, isPrimary: true }],
          },
        }),
      );
      expect(createRes.status).toBe(201);
      const createdJson = await createRes.json();
      const qId = createdJson.data.id as number;
      createdQuestionIds.push(qId);

      // GET by id returns answerKey for author
      const getRes = await getQuestionHandler(
        makeRequest(`/api/instructor/questions/${qId}`),
        { params: Promise.resolve({ id: String(qId) }) },
      );
      expect(getRes.status).toBe(200);
      const getJson = await getRes.json();
      expect(getJson.data.answerKey).toEqual({ correct: true });

      // GET list with filters & pagination
      const listRes = await listQuestionsHandler(
        makeRequest(
          `/api/instructor/questions?type=true_false&difficulty=hard&conceptId=${concept2Id}&courseId=${course1Id}&search=FilterableQuestion&page=1&pageSize=5`,
        ),
      );
      expect(listRes.status).toBe(200);
      const listJson = await listRes.json();
      expect(listJson.data.items.map((i: { id: number }) => i.id)).toEqual([
        qId,
      ]);
      expect(listJson.data.page).toBe(1);
      expect(listJson.data.pageSize).toBe(5);

      // PATCH update
      const patchRes = await patchQuestionHandler(
        makeRequest(`/api/instructor/questions/${qId}`, {
          method: "PATCH",
          origin: BASE_URL,
          body: {
            prompt: `${PREFIX} UpdatedQuestion`,
            ownerUserId: inst2UserId, // forged field ignored
          },
        }),
        { params: Promise.resolve({ id: String(qId) }) },
      );
      expect(patchRes.status).toBe(200);
      const patchJson = await patchRes.json();
      expect(patchJson.data.prompt).toBe(`${PREFIX} UpdatedQuestion`);
      expect(patchJson.data.ownerUserId).toBe(inst1UserId);

      // DELETE soft-delete
      const delRes = await deleteQuestionHandler(
        makeRequest(`/api/instructor/questions/${qId}`, {
          method: "DELETE",
          origin: BASE_URL,
        }),
        { params: Promise.resolve({ id: String(qId) }) },
      );
      expect(delRes.status).toBe(200);

      const afterDelGet = await getQuestionHandler(
        makeRequest(`/api/instructor/questions/${qId}`),
        { params: Promise.resolve({ id: String(qId) }) },
      );
      expect(afterDelGet.status).toBe(404);

      // POST restore
      const restoreRes = await restoreQuestionHandler(
        makeRequest(`/api/instructor/questions/${qId}/restore`, {
          method: "POST",
          origin: BASE_URL,
        }),
        { params: Promise.resolve({ id: String(qId) }) },
      );
      expect(restoreRes.status).toBe(200);

      const afterRestoreGet = await getQuestionHandler(
        makeRequest(`/api/instructor/questions/${qId}`),
        { params: Promise.resolve({ id: String(qId) }) },
      );
      expect(afterRestoreGet.status).toBe(200);
    });

    it("returns 404 on GET, PATCH, DELETE, and restore for another institution's question", async () => {
      mockAccessToken = inst1Token;
      const createRes = await createQuestionHandler(
        makeRequest("/api/instructor/questions", {
          method: "POST",
          origin: BASE_URL,
          body: {
            type: "true_false",
            difficulty: "easy",
            prompt: `${PREFIX} Cross-tenant target`,
            displayData: {},
            answerKey: { correct: false },
            concepts: [{ conceptId: concept1Id, isPrimary: true }],
          },
        }),
      );
      const qId = (await createRes.json()).data.id as number;
      createdQuestionIds.push(qId);

      // Switch to institution 2
      mockAccessToken = inst2Token;

      const getRes = await getQuestionHandler(
        makeRequest(`/api/instructor/questions/${qId}`),
        { params: Promise.resolve({ id: String(qId) }) },
      );
      expect(getRes.status).toBe(404);

      const patchRes = await patchQuestionHandler(
        makeRequest(`/api/instructor/questions/${qId}`, {
          method: "PATCH",
          origin: BASE_URL,
          body: { prompt: "hijack" },
        }),
        { params: Promise.resolve({ id: String(qId) }) },
      );
      expect(patchRes.status).toBe(404);

      const delRes = await deleteQuestionHandler(
        makeRequest(`/api/instructor/questions/${qId}`, {
          method: "DELETE",
          origin: BASE_URL,
        }),
        { params: Promise.resolve({ id: String(qId) }) },
      );
      expect(delRes.status).toBe(404);

      const restoreRes = await restoreQuestionHandler(
        makeRequest(`/api/instructor/questions/${qId}/restore`, {
          method: "POST",
          origin: BASE_URL,
        }),
        { params: Promise.resolve({ id: String(qId) }) },
      );
      expect(restoreRes.status).toBe(404);
    });

    it("returns 400 for invalid question id param", async () => {
      mockAccessToken = inst1Token;

      for (const badId of ["abc", "0", "-5", "1.5"]) {
        const res = await getQuestionHandler(
          makeRequest(`/api/instructor/questions/${badId}`),
          { params: Promise.resolve({ id: badId }) },
        );
        expect(res.status).toBe(400);
      }
    });
  });
});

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

import { prisma } from "@/lib/db/prisma";
import { NotFoundError, ValidationError } from "@/lib/question-bank/errors";
import {
  createQuestion,
  getQuestionForAuthor,
  listQuestions,
  restoreQuestion,
  softDeleteQuestion,
  updateQuestion,
} from "@/services/question-bank-service";

const PREFIX = "__qbtest_s3__";

describe("question-bank-service step 3 integration (adaptive_learning)", () => {
  let inst1UserId: number;
  let inst2UserId: number;
  let indepInstructorUserId: number;
  let studentUserId: number;

  let course1Id: number;
  let course2Id: number;
  let indepCourseId: number;

  let c1Concept1Id: number;
  let c1Concept2Id: number;
  let c2Concept1Id: number;
  let indepConceptId: number;

  let assessmentId: number;
  let attemptId: number;

  const createdQuestionIds: number[] = [];

  beforeAll(async () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;

    const inst1 = await prisma.user.create({
      data: {
        name: `${PREFIX} Inst 1`,
        username: `${PREFIX}inst1_${suffix}`,
        passwordHash: "hash",
        role: "INSTITUTION",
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
        institution: { create: { contactPersonName: `${PREFIX} C2` } },
      },
    });
    inst2UserId = inst2.id;

    const indep = await prisma.user.create({
      data: {
        name: `${PREFIX} Indep`,
        username: `${PREFIX}indep_${suffix}`,
        passwordHash: "hash",
        role: "INSTRUCTOR",
        instructor: {
          create: { instructorType: "INDEPENDENT", institutionId: null },
        },
      },
    });
    indepInstructorUserId = indep.id;

    const student = await prisma.user.create({
      data: {
        name: `${PREFIX} Student`,
        username: `${PREFIX}student_${suffix}`,
        passwordHash: "hash",
        role: "STUDENT",
        student: { create: {} },
      },
    });
    studentUserId = student.id;

    const c1 = await prisma.course.create({
      data: { institution_id: inst1UserId, title: `${PREFIX} Course 1` },
    });
    course1Id = c1.id;

    const c2 = await prisma.course.create({
      data: { institution_id: inst1UserId, title: `${PREFIX} Course 2` },
    });
    course2Id = c2.id;

    const cIndep = await prisma.course.create({
      data: {
        instructor_id: indepInstructorUserId,
        title: `${PREFIX} Indep Course`,
      },
    });
    indepCourseId = cIndep.id;

    c1Concept1Id = (
      await prisma.concept.create({
        data: {
          course_id: course1Id,
          name: `${PREFIX} C1_1`,
          code: `S3_C1_1_${suffix}`,
        },
      })
    ).id;

    c1Concept2Id = (
      await prisma.concept.create({
        data: {
          course_id: course1Id,
          name: `${PREFIX} C1_2`,
          code: `S3_C1_2_${suffix}`,
        },
      })
    ).id;

    c2Concept1Id = (
      await prisma.concept.create({
        data: {
          course_id: course2Id,
          name: `${PREFIX} C2_1`,
          code: `S3_C2_1_${suffix}`,
        },
      })
    ).id;

    indepConceptId = (
      await prisma.concept.create({
        data: {
          course_id: indepCourseId,
          name: `${PREFIX} Indep`,
          code: `S3_IND_${suffix}`,
        },
      })
    ).id;

    const assessment = await prisma.assessment.create({
      data: {
        course_id: course1Id,
        type: "short_quiz",
        title: `${PREFIX} Quiz`,
      },
    });
    assessmentId = assessment.id;

    const attempt = await prisma.assessmentAttempt.create({
      data: {
        assessment_id: assessmentId,
        student_id: studentUserId,
        attempt_number: 1,
        max_score: 10,
      },
    });
    attemptId = attempt.id;
  });

  afterAll(async () => {
    try {
      if (attemptId) {
        await prisma.attemptQuestion.deleteMany({
          where: { attempt_id: attemptId },
        });
        await prisma.assessmentAttempt.deleteMany({
          where: { id: attemptId },
        });
      }
      if (assessmentId) {
        await prisma.assessment.deleteMany({ where: { id: assessmentId } });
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
      const conceptIds = [
        c1Concept1Id,
        c1Concept2Id,
        c2Concept1Id,
        indepConceptId,
      ].filter(Boolean);
      if (conceptIds.length > 0) {
        await prisma.concept.deleteMany({ where: { id: { in: conceptIds } } });
      }
      const courseIds = [course1Id, course2Id, indepCourseId].filter(Boolean);
      if (courseIds.length > 0) {
        await prisma.course.deleteMany({ where: { id: { in: courseIds } } });
      }
      const userIds = [
        indepInstructorUserId,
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

  describe("updateQuestion (in-place vs Copy-on-Write)", () => {
    it("updates unused question version in-place without creating version 2", async () => {
      const actor = { userId: inst1UserId, role: "INSTITUTION" as const };
      const q = await createQuestion(actor, {
        type: "multiple_choice",
        difficulty: "easy",
        bloomLevel: "remember",
        prompt: `${PREFIX} In-place original`,
        displayData: {
          options: [
            { id: "a", label: "أ" },
            { id: "b", label: "ب" },
          ],
          shuffleable: true,
        },
        answerKey: { correctOptionId: "a" },
        concepts: [{ conceptId: c1Concept1Id, isPrimary: true }],
      });
      createdQuestionIds.push(q.id);

      const updated = await updateQuestion(actor, q.id, {
        prompt: `${PREFIX} In-place updated`,
        difficulty: "medium",
        answerKey: { correctOptionId: "b" },
      });

      expect(updated.versionId).toBe(q.versionId);
      expect(updated.versionNumber).toBe(1);
      expect(updated.prompt).toBe(`${PREFIX} In-place updated`);
      expect(updated.difficulty).toBe("medium");
      expect(updated.answerKey).toEqual({ correctOptionId: "b" });

      const versionCount = await prisma.questionVersion.count({
        where: { question_id: q.id },
      });
      expect(versionCount).toBe(1);
    });

    it("uses Copy-on-Write when version is referenced in AttemptQuestion, preserving v1, its answerKey, and AttemptQuestion", async () => {
      const actor = { userId: inst1UserId, role: "INSTITUTION" as const };
      const q = await createQuestion(actor, {
        type: "true_false",
        difficulty: "easy",
        prompt: `${PREFIX} COW v1 prompt`,
        displayData: {},
        answerKey: { correct: true },
        concepts: [{ conceptId: c1Concept1Id, isPrimary: true }],
      });
      createdQuestionIds.push(q.id);

      const attemptQ = await prisma.attemptQuestion.create({
        data: {
          attempt_id: attemptId,
          question_id: q.id,
          question_version_id: q.versionId,
          order_index: 1,
          points: 2,
        },
      });

      const updated = await updateQuestion(actor, q.id, {
        prompt: `${PREFIX} COW v2 prompt`,
        answerKey: { correct: false },
      });

      expect(updated.versionNumber).toBe(2);
      expect(updated.versionId).not.toBe(q.versionId);
      expect(updated.prompt).toBe(`${PREFIX} COW v2 prompt`);
      expect(updated.answerKey).toEqual({ correct: false });

      // Verify current_version_id points to v2
      const dbQuestion = await prisma.question.findUnique({
        where: { id: q.id },
      });
      expect(dbQuestion?.current_version_id).toBe(updated.versionId);

      // Verify v1 and its answerKey remain untouched
      const v1 = await prisma.questionVersion.findUnique({
        where: { id: q.versionId },
        include: { answerKey: true },
      });
      expect(v1?.prompt).toBe(`${PREFIX} COW v1 prompt`);
      expect(v1?.answerKey?.answer_key).toEqual({ correct: true });

      // Verify AttemptQuestion still points to v1
      const dbAttemptQ = await prisma.attemptQuestion.findUnique({
        where: { id: attemptQ.id },
      });
      expect(dbAttemptQ?.question_version_id).toBe(q.versionId);
    });

    it("rejects changing question type and enforces primary concept rule on concept update", async () => {
      const actor = { userId: inst1UserId, role: "INSTITUTION" as const };
      const q = await createQuestion(actor, {
        type: "true_false",
        difficulty: "easy",
        prompt: `${PREFIX} Type lock`,
        displayData: {},
        answerKey: { correct: true },
        concepts: [{ conceptId: c1Concept1Id, isPrimary: true }],
      });
      createdQuestionIds.push(q.id);

      await expect(
        updateQuestion(actor, q.id, { type: "essay" } as never),
      ).rejects.toThrow(ValidationError);

      await expect(
        updateQuestion(actor, q.id, {
          concepts: [
            { conceptId: c1Concept1Id, isPrimary: true },
            { conceptId: c1Concept2Id, isPrimary: true },
          ],
        }),
      ).rejects.toThrow(ValidationError);
    });

    it("rolls back completely if updateQuestion fails mid-transaction (counts before and after unchanged)", async () => {
      const actor = { userId: inst1UserId, role: "INSTITUTION" as const };
      const q = await createQuestion(actor, {
        type: "true_false",
        difficulty: "easy",
        prompt: `${PREFIX} Update rollback original`,
        displayData: {},
        answerKey: { correct: true },
        concepts: [{ conceptId: c1Concept1Id, isPrimary: true }],
      });
      createdQuestionIds.push(q.id);

      const [beforeQ, beforeV, beforeC] = await Promise.all([
        prisma.question.count({ where: { id: q.id } }),
        prisma.questionVersion.count({ where: { question_id: q.id } }),
        prisma.questionConcept.count({ where: { question_id: q.id } }),
      ]);

      await expect(
        updateQuestion(actor, q.id, {
          prompt: `${PREFIX} Should roll back`,
          concepts: [
            { conceptId: c1Concept1Id, isPrimary: false },
            { conceptId: c1Concept2Id, isPrimary: false }, // 0 primary -> ValidationError inside tx
          ],
        }),
      ).rejects.toThrow(ValidationError);

      const [afterQ, afterV, afterC] = await Promise.all([
        prisma.question.count({ where: { id: q.id } }),
        prisma.questionVersion.count({ where: { question_id: q.id } }),
        prisma.questionConcept.count({ where: { question_id: q.id } }),
      ]);

      expect(afterQ).toBe(beforeQ);
      expect(afterV).toBe(beforeV);
      expect(afterC).toBe(beforeC);

      const untouched = await getQuestionForAuthor(actor, q.id);
      expect(untouched.prompt).toBe(`${PREFIX} Update rollback original`);
    });
  });

  describe("softDeleteQuestion, restoreQuestion & isolation", () => {
    it("soft deletes a used question without deleting QuestionVersion or AttemptQuestion, and restores it", async () => {
      const actor = { userId: inst1UserId, role: "INSTITUTION" as const };
      const q = await createQuestion(actor, {
        type: "true_false",
        difficulty: "easy",
        prompt: `${PREFIX} Soft delete used`,
        displayData: {},
        answerKey: { correct: true },
        concepts: [{ conceptId: c1Concept1Id, isPrimary: true }],
      });
      createdQuestionIds.push(q.id);

      const aq = await prisma.attemptQuestion.create({
        data: {
          attempt_id: attemptId,
          question_id: q.id,
          question_version_id: q.versionId,
          order_index: 2,
          points: 1,
        },
      });

      // Active question has deletedAt === null in listQuestions
      const activeList = await listQuestions(actor, {
        search: `${PREFIX} Soft delete used`,
      });
      const activeSummary = activeList.items.find((i) => i.id === q.id);
      expect(activeSummary).toBeDefined();
      expect(activeSummary!.deletedAt).toBeNull();

      await softDeleteQuestion(actor, q.id);

      // Version & AttemptQuestion remain intact
      expect(
        await prisma.questionVersion.findUnique({ where: { id: q.versionId } }),
      ).not.toBeNull();
      expect(
        await prisma.attemptQuestion.findUnique({ where: { id: aq.id } }),
      ).not.toBeNull();

      // Hidden from default listQuestions, visible with includeArchived
      const defaultList = await listQuestions(actor, {
        search: `${PREFIX} Soft delete used`,
      });
      expect(defaultList.items.map((i) => i.id)).not.toContain(q.id);

      const archivedList = await listQuestions(actor, {
        search: `${PREFIX} Soft delete used`,
        includeArchived: true,
      });
      const deletedSummary = archivedList.items.find((i) => i.id === q.id);
      expect(deletedSummary).toBeDefined();
      expect(typeof deletedSummary!.deletedAt).toBe("string");

      // Cannot update deleted question (or activate it via updateQuestion)
      await expect(
        updateQuestion(actor, q.id, { isActive: true }),
      ).rejects.toThrow(NotFoundError);

      // Restore
      await restoreQuestion(actor, q.id);
      const restored = await getQuestionForAuthor(actor, q.id);
      expect(restored.isActive).toBe(true);

      const restoredList = await listQuestions(actor, {
        search: `${PREFIX} Soft delete used`,
      });
      const restoredSummary = restoredList.items.find((i) => i.id === q.id);
      expect(restoredSummary).toBeDefined();
      expect(restoredSummary!.deletedAt).toBeNull();
    });

    it("rejects update, softDelete, and restore by independent instructor or another institution with NOT_FOUND", async () => {
      const inst1Actor = { userId: inst1UserId, role: "INSTITUTION" as const };
      const indepActor = {
        userId: indepInstructorUserId,
        role: "INSTRUCTOR" as const,
      };
      const inst2Actor = { userId: inst2UserId, role: "INSTITUTION" as const };

      const q = await createQuestion(inst1Actor, {
        type: "true_false",
        difficulty: "easy",
        prompt: `${PREFIX} Cross-tenant mutation`,
        displayData: {},
        answerKey: { correct: true },
        concepts: [{ conceptId: c1Concept1Id, isPrimary: true }],
      });
      createdQuestionIds.push(q.id);

      for (const intruder of [indepActor, inst2Actor]) {
        await expect(
          updateQuestion(intruder, q.id, { prompt: "hacked" }),
        ).rejects.toThrow(NotFoundError);
        await expect(softDeleteQuestion(intruder, q.id)).rejects.toThrow(
          NotFoundError,
        );
        await expect(restoreQuestion(intruder, q.id)).rejects.toThrow(
          NotFoundError,
        );
      }
    });
  });

  describe("listQuestions filters, pagination & owner isolation", () => {
    it("filters by type, difficulty, bloomLevel, conceptId, courseId, search, paginates, and isolates owners", async () => {
      const inst1Actor = { userId: inst1UserId, role: "INSTITUTION" as const };
      const indepActor = {
        userId: indepInstructorUserId,
        role: "INSTRUCTOR" as const,
      };

      const q1 = await createQuestion(inst1Actor, {
        type: "essay",
        difficulty: "hard",
        bloomLevel: "evaluate",
        prompt: `${PREFIX} AlphaUniqueTerm`,
        displayData: { maxLength: 500, guidelines: "اكتب" },
        answerKey: { sampleAnswer: "إجابة" },
        gradingConfig: {
          rubricVersion: 1,
          criteria: [{ name: "معيار", maxPoints: 5, description: "وصف" }],
        },
        concepts: [{ conceptId: c2Concept1Id, isPrimary: true }],
      });
      createdQuestionIds.push(q1.id);

      const q2 = await createQuestion(inst1Actor, {
        type: "ordering",
        difficulty: "medium",
        bloomLevel: "apply",
        prompt: `${PREFIX} BetaTerm`,
        displayData: {
          items: [
            { id: "1", label: "أ" },
            { id: "2", label: "ب" },
          ],
        },
        answerKey: { correctOrder: ["1", "2"] },
        concepts: [{ conceptId: c1Concept2Id, isPrimary: true }],
      });
      createdQuestionIds.push(q2.id);

      const qIndep = await createQuestion(indepActor, {
        type: "essay",
        difficulty: "hard",
        bloomLevel: "evaluate",
        prompt: `${PREFIX} AlphaUniqueTerm`,
        displayData: { maxLength: 500, guidelines: "اكتب" },
        answerKey: { sampleAnswer: "إجابة" },
        gradingConfig: {
          rubricVersion: 1,
          criteria: [{ name: "معيار", maxPoints: 5, description: "وصف" }],
        },
        concepts: [{ conceptId: indepConceptId, isPrimary: true }],
      });
      createdQuestionIds.push(qIndep.id);

      // Type filter + owner isolation
      const byType = await listQuestions(inst1Actor, { type: "essay" });
      expect(byType.items.map((i) => i.id)).toContain(q1.id);
      expect(byType.items.map((i) => i.id)).not.toContain(qIndep.id);

      // Difficulty filter
      const byDiff = await listQuestions(inst1Actor, { difficulty: "hard" });
      expect(byDiff.items.map((i) => i.id)).toContain(q1.id);
      expect(byDiff.items.map((i) => i.id)).not.toContain(q2.id);

      // Bloom filter
      const byBloom = await listQuestions(inst1Actor, { bloomLevel: "apply" });
      expect(byBloom.items.map((i) => i.id)).toContain(q2.id);
      expect(byBloom.items.map((i) => i.id)).not.toContain(q1.id);

      // conceptId filter
      const byConcept = await listQuestions(inst1Actor, {
        conceptId: c2Concept1Id,
      });
      expect(byConcept.items.map((i) => i.id)).toContain(q1.id);
      expect(byConcept.items.map((i) => i.id)).not.toContain(q2.id);

      // courseId filter
      const byCourse = await listQuestions(inst1Actor, { courseId: course2Id });
      expect(byCourse.items.map((i) => i.id)).toContain(q1.id);
      expect(byCourse.items.map((i) => i.id)).not.toContain(q2.id);

      // Search filter
      const bySearch = await listQuestions(inst1Actor, {
        search: "AlphaUniqueTerm",
      });
      expect(bySearch.items.map((i) => i.id)).toEqual([q1.id]);

      // Pagination
      const page1 = await listQuestions(inst1Actor, {
        search: PREFIX,
        page: 1,
        pageSize: 2,
      });
      const page2 = await listQuestions(inst1Actor, {
        search: PREFIX,
        page: 2,
        pageSize: 2,
      });
      expect(page1.items).toHaveLength(2);
      expect(page1.total).toBeGreaterThanOrEqual(3);
      expect(page1.totalPages).toBeGreaterThanOrEqual(2);
      expect(page2.items.length).toBeGreaterThanOrEqual(1);
      expect(page1.items.map((i) => i.id)).not.toContain(page2.items[0].id);
    });
  });
});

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
import { NotFoundError } from "@/lib/question-bank/errors";
import { createQuestion } from "@/services/question-bank-service";
import {
  createAssessment,
  updateAssessment,
} from "@/services/assessment-service";
import {
  ATTEMPT_STATUS,
  getAttemptResult,
  startAttempt,
  submitAttempt,
} from "@/services/student-assessment-service";

const PREFIX = "__saresult__";

describe("student-assessment-service getAttemptResult integration (adaptive_learning)", () => {
  let instUserId: number;
  let student1UserId: number;
  let student2UserId: number;

  let courseId: number;
  let enrollment1Id: number;
  let enrollment2Id: number;
  let conceptId: number;

  let tfQId: number;
  let essayQId: number;

  const createdQuestionIds: number[] = [];
  const createdAssessmentIds: number[] = [];

  beforeAll(async () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;

    instUserId = (
      await prisma.user.create({
        data: {
          name: `${PREFIX} Inst`,
          username: `${PREFIX}inst_${suffix}`,
          passwordHash: "hash",
          role: "INSTITUTION",
          emailVerified: true,
          institution: { create: { contactPersonName: `${PREFIX} Contact` } },
        },
      })
    ).id;

    student1UserId = (
      await prisma.user.create({
        data: {
          name: `${PREFIX} Student 1`,
          username: `${PREFIX}s1_${suffix}`,
          passwordHash: "hash",
          role: "STUDENT",
          emailVerified: true,
          student: { create: {} },
        },
      })
    ).id;

    student2UserId = (
      await prisma.user.create({
        data: {
          name: `${PREFIX} Student 2`,
          username: `${PREFIX}s2_${suffix}`,
          passwordHash: "hash",
          role: "STUDENT",
          emailVerified: true,
          student: { create: {} },
        },
      })
    ).id;

    courseId = (
      await prisma.course.create({
        data: { institution_id: instUserId, title: `${PREFIX} Course` },
      })
    ).id;

    enrollment1Id = (
      await prisma.courseEnrollment.create({
        data: {
          institution_id: instUserId,
          course_id: courseId,
          student_id: student1UserId,
          status: "active",
        },
      })
    ).id;

    enrollment2Id = (
      await prisma.courseEnrollment.create({
        data: {
          institution_id: instUserId,
          course_id: courseId,
          student_id: student2UserId,
          status: "active",
        },
      })
    ).id;

    conceptId = (
      await prisma.concept.create({
        data: {
          course_id: courseId,
          name: `${PREFIX} Concept`,
          code: `SAR_C_${suffix}`,
        },
      })
    ).id;

    const instActor = { userId: instUserId, role: "INSTITUTION" as const };

    tfQId = (
      await createQuestion(instActor, {
        type: "true_false",
        difficulty: "easy",
        prompt: `${PREFIX} TF Secret Prompt`,
        displayData: {},
        answerKey: { correct: true },
        explanation: `${PREFIX} TF Secret Explanation`,
        concepts: [{ conceptId, isPrimary: true }],
      })
    ).id;
    createdQuestionIds.push(tfQId);

    essayQId = (
      await createQuestion(instActor, {
        type: "essay",
        difficulty: "medium",
        prompt: `${PREFIX} Essay`,
        displayData: { maxLength: 500, guidelines: "اكتب بوضوح" },
        answerKey: { sampleAnswer: `${PREFIX} Secret Sample Answer` },
        gradingConfig: {
          rubricVersion: 1,
          criteria: [{ name: "Main", maxPoints: 5, description: "المحتوى" }],
        },
        concepts: [{ conceptId, isPrimary: true }],
      })
    ).id;
    createdQuestionIds.push(essayQId);
  });

  afterAll(async () => {
    try {
      if (createdAssessmentIds.length > 0) {
        await prisma.essayGrading.deleteMany({
          where: {
            studentAnswer: {
              attempt: { assessment_id: { in: createdAssessmentIds } },
            },
          },
        });
        await prisma.studentAnswer.deleteMany({
          where: {
            attempt: { assessment_id: { in: createdAssessmentIds } },
          },
        });
        await prisma.attemptQuestion.deleteMany({
          where: {
            attempt: { assessment_id: { in: createdAssessmentIds } },
          },
        });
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
      const enrollmentIds = [enrollment1Id, enrollment2Id].filter(Boolean);
      if (enrollmentIds.length > 0) {
        await prisma.courseEnrollment.deleteMany({
          where: { id: { in: enrollmentIds } },
        });
      }
      if (conceptId) {
        await prisma.concept.deleteMany({ where: { id: conceptId } });
      }
      if (courseId) {
        await prisma.course.deleteMany({ where: { id: courseId } });
      }
      const userIds = [student1UserId, student2UserId, instUserId].filter(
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

  async function createPublishedAssessment(
    fixedQuestions: Array<{ questionId: number; orderIndex: number; points: number }>,
  ) {
    const instActor = { userId: instUserId, role: "INSTITUTION" as const };
    const created = await createAssessment(instActor, {
      courseId,
      type: "short_quiz",
      title: `${PREFIX} Quiz ${Date.now()}`,
      selectionMode: "fixed",
      passingScore: 0.7,
      timeLimitMinutes: 20,
      maxAttempts: 3,
      allowRetake: true,
      fixedQuestions,
    });
    createdAssessmentIds.push(created.id);
    await updateAssessment(instActor, created.id, { isPublished: true });
    return created;
  }

  it("returns submitted/graded attempt result without leaking answer_key or explanation", async () => {
    const assessment = await createPublishedAssessment([
      { questionId: tfQId, orderIndex: 1, points: 2 },
      { questionId: essayQId, orderIndex: 2, points: 5 },
    ]);

    const start = await startAttempt({
      studentUserId: student1UserId,
      assessmentId: assessment.id,
    });

    const tfAqId = start.questions.find(
      (q) => q.questionId === tfQId,
    )!.attemptQuestionId;
    const essayAqId = start.questions.find(
      (q) => q.questionId === essayQId,
    )!.attemptQuestionId;

    await submitAttempt({
      studentUserId: student1UserId,
      attemptId: start.attemptId,
      answers: [
        { attemptQuestionId: tfAqId, answer: { selected: true } },
        { attemptQuestionId: essayAqId, answer: { text: "إجابة مقالية" } },
      ],
    });

    const result = await getAttemptResult(student1UserId, start.attemptId);

    expect(result.attemptId).toBe(start.attemptId);
    expect(result.status).toBe(ATTEMPT_STATUS.SUBMITTED);
    expect(result.score).toBe(2);
    expect(result.maxScore).toBe(7);
    expect(result.passed).toBeNull();
    expect(result.hasPendingEssay).toBe(true);
    expect(result.questions).toHaveLength(2);
    expect(result.questions[0]).toEqual({
      attemptQuestionId: tfAqId,
      questionId: tfQId,
      gradingStatus: "AUTO_GRADED",
      isCorrect: true,
      pointsEarned: 2,
      maxPoints: 2,
    });
    expect(result.questions[1]).toEqual({
      attemptQuestionId: essayAqId,
      questionId: essayQId,
      gradingStatus: "PENDING",
      isCorrect: null,
      pointsEarned: 0,
      maxPoints: 5,
    });

    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain("Secret Explanation");
    expect(serialized).not.toContain("Secret Sample Answer");
    expect(serialized).not.toContain("answer_key");
    expect(serialized).not.toContain("answerKey");
  });

  it("rejects another student's attempt with NotFoundError", async () => {
    const assessment = await createPublishedAssessment([
      { questionId: tfQId, orderIndex: 1, points: 2 },
    ]);

    const start = await startAttempt({
      studentUserId: student1UserId,
      assessmentId: assessment.id,
    });
    await submitAttempt({
      studentUserId: student1UserId,
      attemptId: start.attemptId,
      answers: [
        {
          attemptQuestionId: start.questions[0]!.attemptQuestionId,
          answer: { selected: true },
        },
      ],
    });

    await expect(
      getAttemptResult(student2UserId, start.attemptId),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("rejects an in_progress attempt with CONFLICT", async () => {
    const assessment = await createPublishedAssessment([
      { questionId: tfQId, orderIndex: 1, points: 2 },
    ]);

    const start = await startAttempt({
      studentUserId: student1UserId,
      assessmentId: assessment.id,
    });

    await expect(
      getAttemptResult(student1UserId, start.attemptId),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });
});

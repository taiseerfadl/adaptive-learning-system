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
import {
  ForbiddenError,
  ValidationError,
} from "@/lib/question-bank/errors";
import { createQuestion } from "@/services/question-bank-service";
import {
  createAssessment,
  updateAssessment,
} from "@/services/assessment-service";
import {
  ATTEMPT_STATUS,
  startAttempt,
  submitAttempt,
} from "@/services/student-assessment-service";

const PREFIX = "__sassubmit__";

describe("student-assessment-service submitAttempt integration (adaptive_learning)", () => {
  let instUserId: number;
  let student1UserId: number;
  let student2UserId: number;

  let courseId: number;
  let enrollment1Id: number;
  let enrollment2Id: number;
  let concept1Id: number;
  let concept2Id: number;

  let mcQId: number;
  let tfQId: number;
  let fbQId: number;
  let matchQId: number;
  let orderQId: number;
  let essayQId: number;

  const createdQuestionIds: number[] = [];
  const createdAssessmentIds: number[] = [];

  beforeAll(async () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;

    const inst = await prisma.user.create({
      data: {
        name: `${PREFIX} Inst`,
        username: `${PREFIX}inst_${suffix}`,
        passwordHash: "hash",
        role: "INSTITUTION",
        emailVerified: true,
        institution: { create: { contactPersonName: `${PREFIX} Contact` } },
      },
    });
    instUserId = inst.id;

    const s1 = await prisma.user.create({
      data: {
        name: `${PREFIX} Student 1`,
        username: `${PREFIX}s1_${suffix}`,
        passwordHash: "hash",
        role: "STUDENT",
        emailVerified: true,
        student: { create: {} },
      },
    });
    student1UserId = s1.id;

    const s2 = await prisma.user.create({
      data: {
        name: `${PREFIX} Student 2`,
        username: `${PREFIX}s2_${suffix}`,
        passwordHash: "hash",
        role: "STUDENT",
        emailVerified: true,
        student: { create: {} },
      },
    });
    student2UserId = s2.id;

    const course = await prisma.course.create({
      data: { institution_id: instUserId, title: `${PREFIX} Course` },
    });
    courseId = course.id;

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

    concept1Id = (
      await prisma.concept.create({
        data: {
          course_id: courseId,
          name: `${PREFIX} Concept 1`,
          code: `SASS_C1_${suffix}`,
        },
      })
    ).id;

    concept2Id = (
      await prisma.concept.create({
        data: {
          course_id: courseId,
          name: `${PREFIX} Concept 2`,
          code: `SASS_C2_${suffix}`,
        },
      })
    ).id;

    const instActor = { userId: instUserId, role: "INSTITUTION" as const };

    mcQId = (
      await createQuestion(instActor, {
        type: "multiple_choice",
        difficulty: "easy",
        prompt: `${PREFIX} MC`,
        displayData: {
          options: [
            { id: "a", label: "A" },
            { id: "b", label: "B" },
          ],
          shuffleable: false,
        },
        answerKey: { correctOptionId: "a" },
        explanation: "MC secret explanation",
        concepts: [
          { conceptId: concept1Id, isPrimary: true },
          { conceptId: concept2Id, isPrimary: false },
        ],
      })
    ).id;
    createdQuestionIds.push(mcQId);

    tfQId = (
      await createQuestion(instActor, {
        type: "true_false",
        difficulty: "easy",
        prompt: `${PREFIX} TF`,
        displayData: {},
        answerKey: { correct: true },
        concepts: [{ conceptId: concept1Id, isPrimary: true }],
      })
    ).id;
    createdQuestionIds.push(tfQId);

    fbQId = (
      await createQuestion(instActor, {
        type: "fill_blank",
        difficulty: "medium",
        prompt: `${PREFIX} FB`,
        displayData: {
          template: "عاصمة مصر {{blank_1}} ولغتها {{blank_2}}",
          blanksCount: 2,
        },
        answerKey: {
          blanks: [
            { index: 1, accepted: ["القاهرة"], caseSensitive: false },
            { index: 2, accepted: ["العربية"], caseSensitive: false },
          ],
        },
        gradingConfig: {
          trimWhitespace: true,
          normalizeArabic: true,
        },
        concepts: [{ conceptId: concept2Id, isPrimary: true }],
      })
    ).id;
    createdQuestionIds.push(fbQId);

    matchQId = (
      await createQuestion(instActor, {
        type: "matching",
        difficulty: "medium",
        prompt: `${PREFIX} Match`,
        displayData: {
          leftItems: [
            { id: "l1", label: "1" },
            { id: "l2", label: "2" },
          ],
          rightItems: [
            { id: "r1", label: "One" },
            { id: "r2", label: "Two" },
          ],
        },
        answerKey: {
          pairs: { l1: "r1", l2: "r2" },
        },
        concepts: [{ conceptId: concept2Id, isPrimary: true }],
      })
    ).id;
    createdQuestionIds.push(matchQId);

    orderQId = (
      await createQuestion(instActor, {
        type: "ordering",
        difficulty: "medium",
        prompt: `${PREFIX} Order`,
        displayData: {
          items: [
            { id: "i1", label: "First" },
            { id: "i2", label: "Second" },
            { id: "i3", label: "Third" },
            { id: "i4", label: "Fourth" },
          ],
        },
        answerKey: {
          correctOrder: ["i1", "i2", "i3", "i4"],
        },
        concepts: [{ conceptId: concept1Id, isPrimary: true }],
      })
    ).id;
    createdQuestionIds.push(orderQId);

    essayQId = (
      await createQuestion(instActor, {
        type: "essay",
        difficulty: "hard",
        prompt: `${PREFIX} Essay`,
        displayData: {
          maxLength: 1000,
          guidelines: "اكتب بإيجاز",
        },
        answerKey: {
          sampleAnswer: "نموذج إجابة",
        },
        gradingConfig: {
          rubricVersion: 1,
          criteria: [
            { name: "Clarity", maxPoints: 3, description: "وضوح الفكرة" },
            { name: "Depth", maxPoints: 2, description: "عمق التحليل" },
          ],
        },
        concepts: [{ conceptId: concept1Id, isPrimary: true }],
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
      const conceptIds = [concept1Id, concept2Id].filter(Boolean);
      if (conceptIds.length > 0) {
        await prisma.concept.deleteMany({ where: { id: { in: conceptIds } } });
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

  async function createPublishedFixedAssessment(
    fixedQuestions: Array<{ questionId: number; orderIndex: number; points: number }>,
    overrides: Partial<Parameters<typeof createAssessment>[1]> = {},
  ) {
    const instActor = { userId: instUserId, role: "INSTITUTION" as const };
    const created = await createAssessment(instActor, {
      courseId,
      type: "short_quiz",
      title: `${PREFIX} Quiz ${Date.now()}`,
      selectionMode: "fixed",
      passingScore: 0.7,
      timeLimitMinutes: 20,
      maxAttempts: 5,
      allowRetake: true,
      shuffleQuestions: false,
      shuffleOptions: false,
      fixedQuestions,
      ...overrides,
    });
    createdAssessmentIds.push(created.id);
    await updateAssessment(instActor, created.id, { isPublished: true });
    return created;
  }

  // ── 1. Auto-grading all 5 objective types (correct, wrong, partial, malformed)
  it("grades all 5 objective question types (correct, wrong, partial) and handles malformed answer shapes as 0", async () => {
    const assessment = await createPublishedFixedAssessment([
      { questionId: mcQId, orderIndex: 1, points: 2 },
      { questionId: tfQId, orderIndex: 2, points: 2 },
      { questionId: fbQId, orderIndex: 3, points: 4 },
      { questionId: matchQId, orderIndex: 4, points: 4 },
      { questionId: orderQId, orderIndex: 5, points: 4 },
    ]);

    // Attempt A: all correct (full score 16/16 = 100%, passed = true)
    const startA = await startAttempt({
      studentUserId: student1UserId,
      assessmentId: assessment.id,
    });
    const aqByQId = new Map(
      startA.questions.map((q) => [q.questionId, q.attemptQuestionId]),
    );

    const resA = await submitAttempt({
      studentUserId: student1UserId,
      attemptId: startA.attemptId,
      answers: [
        { attemptQuestionId: aqByQId.get(mcQId)!, answer: { selectedOptionId: "a" } },
        { attemptQuestionId: aqByQId.get(tfQId)!, answer: { selected: true } },
        {
          attemptQuestionId: aqByQId.get(fbQId)!,
          answer: {
            blanks: [
              // Tests Arabic normalization (القاهره matches القاهرة) + trim
              { index: 1, value: "  القاهره " },
              { index: 2, value: "العربية" },
            ],
          },
        },
        {
          attemptQuestionId: aqByQId.get(matchQId)!,
          answer: { pairs: { l1: "r1", l2: "r2" } },
        },
        {
          attemptQuestionId: aqByQId.get(orderQId)!,
          answer: { orderedIds: ["i1", "i2", "i3", "i4"] },
        },
      ],
    });

    expect(resA.status).toBe(ATTEMPT_STATUS.GRADED);
    expect(resA.score).toBe(16);
    expect(resA.maxScore).toBe(16);
    expect(resA.scorePercent).toBe(100);
    expect(resA.passed).toBe(true);
    expect(resA.hasPendingEssay).toBe(false);
    expect(resA.questions.every((q) => q.isCorrect === true)).toBe(true);
    // Ensure answer_key and explanation are not leaked
    expect(JSON.stringify(resA)).not.toContain("MC secret explanation");
    expect(JSON.stringify(resA)).not.toContain("correctOptionId");
    // Concept outcomes returned for primary concepts within course
    expect(resA.conceptOutcomes).toEqual([
      { questionId: mcQId, conceptId: concept1Id, isCorrect: true },
      { questionId: tfQId, conceptId: concept1Id, isCorrect: true },
      { questionId: fbQId, conceptId: concept2Id, isCorrect: true },
      { questionId: matchQId, conceptId: concept2Id, isCorrect: true },
      { questionId: orderQId, conceptId: concept1Id, isCorrect: true },
    ]);

    // Attempt B: partial credit on fill_blank (1/2 -> 2), matching (1/2 -> 2), ordering (2/4 -> 2),
    // wrong TF (0), malformed MC (string instead of object -> 0, does not throw)
    const startB = await startAttempt({
      studentUserId: student1UserId,
      assessmentId: assessment.id,
    });
    const aqB = new Map(
      startB.questions.map((q) => [q.questionId, q.attemptQuestionId]),
    );

    const resB = await submitAttempt({
      studentUserId: student1UserId,
      attemptId: startB.attemptId,
      answers: [
        { attemptQuestionId: aqB.get(mcQId)!, answer: "malformed-string" },
        { attemptQuestionId: aqB.get(tfQId)!, answer: { selected: false } },
        {
          attemptQuestionId: aqB.get(fbQId)!,
          answer: {
            blanks: [
              { index: 1, value: "القاهرة" },
              { index: 2, value: "الفرنسية" },
            ],
          },
        },
        {
          attemptQuestionId: aqB.get(matchQId)!,
          answer: { pairs: { l1: "r1", l2: "r1" } },
        },
        {
          attemptQuestionId: aqB.get(orderQId)!,
          answer: { orderedIds: ["i1", "i2", "i4", "i3"] },
        },
      ],
    });

    expect(resB.status).toBe(ATTEMPT_STATUS.GRADED);
    expect(resB.score).toBe(6); // 0 + 0 + 2 + 2 + 2
    expect(resB.scorePercent).toBe(37.5);
    expect(resB.passed).toBe(false);
    expect(resB.questions.map((q) => q.pointsEarned)).toEqual([0, 0, 2, 2, 2]);
    expect(resB.questions.map((q) => q.isCorrect)).toEqual([
      false,
      false,
      false,
      false,
      false,
    ]);
  });

  // ── 2. Essay question stays PENDING with EssayGrading & passed = null ────
  it("keeps essay PENDING with EssayGrading row, status submitted, passed null, and provisional score", async () => {
    const assessment = await createPublishedFixedAssessment([
      { questionId: mcQId, orderIndex: 1, points: 2 },
      { questionId: essayQId, orderIndex: 2, points: 5 },
    ]);

    const start = await startAttempt({
      studentUserId: student1UserId,
      assessmentId: assessment.id,
    });
    const aqByQId = new Map(
      start.questions.map((q) => [q.questionId, q.attemptQuestionId]),
    );

    const res = await submitAttempt({
      studentUserId: student1UserId,
      attemptId: start.attemptId,
      answers: [
        { attemptQuestionId: aqByQId.get(mcQId)!, answer: { selectedOptionId: "a" } },
        { attemptQuestionId: aqByQId.get(essayQId)!, answer: { text: "إجابة الطالب المقالية" } },
      ],
    });

    expect(res.status).toBe(ATTEMPT_STATUS.SUBMITTED);
    expect(res.hasPendingEssay).toBe(true);
    expect(res.passed).toBeNull();
    expect(res.score).toBe(2); // provisional score without essay
    expect(res.maxScore).toBe(7);

    const essayOutcome = res.questions.find((q) => q.questionId === essayQId)!;
    expect(essayOutcome.gradingStatus).toBe("PENDING");
    expect(essayOutcome.isCorrect).toBeNull();
    expect(essayOutcome.pointsEarned).toBe(0);

    const dbEssayAnswer = await prisma.studentAnswer.findUnique({
      where: { attempt_question_id: aqByQId.get(essayQId)! },
      include: { essayGrading: true },
    });
    expect(dbEssayAnswer).not.toBeNull();
    expect(dbEssayAnswer!.grading_status).toBe("PENDING");
    expect(dbEssayAnswer!.essayGrading).not.toBeNull();
    expect(dbEssayAnswer!.essayGrading!.status).toBe("PENDING_AI");
    expect(Number(dbEssayAnswer!.essayGrading!.ai_max_score)).toBe(5);
  });

  // ── 3. Passing threshold at exactly 70% ──────────────────────────────────
  it("marks passed = true at exactly 70% passing_score", async () => {
    const assessment = await createPublishedFixedAssessment(
      [
        { questionId: mcQId, orderIndex: 1, points: 7 },
        { questionId: tfQId, orderIndex: 2, points: 3 },
      ],
      { passingScore: 0.7 },
    );

    const start = await startAttempt({
      studentUserId: student1UserId,
      assessmentId: assessment.id,
    });
    const aqByQId = new Map(
      start.questions.map((q) => [q.questionId, q.attemptQuestionId]),
    );

    const res = await submitAttempt({
      studentUserId: student1UserId,
      attemptId: start.attemptId,
      answers: [
        { attemptQuestionId: aqByQId.get(mcQId)!, answer: { selectedOptionId: "a" } },
        { attemptQuestionId: aqByQId.get(tfQId)!, answer: { selected: false } },
      ],
    });

    expect(res.score).toBe(7);
    expect(res.maxScore).toBe(10);
    expect(res.scorePercent).toBe(70);
    expect(res.passed).toBe(true);
  });

  // ── 4. Double submission rejected with CONFLICT ──────────────────────────
  it("rejects double submission with CONFLICT", async () => {
    const assessment = await createPublishedFixedAssessment([
      { questionId: tfQId, orderIndex: 1, points: 1 },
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
      submitAttempt({
        studentUserId: student1UserId,
        attemptId: start.attemptId,
        answers: [
          {
            attemptQuestionId: start.questions[0]!.attemptQuestionId,
            answer: { selected: true },
          },
        ],
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  // ── 5. Submitting another student's attempt rejected with FORBIDDEN ──────
  it("rejects submitting another student's attempt with FORBIDDEN", async () => {
    const assessment = await createPublishedFixedAssessment([
      { questionId: tfQId, orderIndex: 1, points: 1 },
    ]);

    const start = await startAttempt({
      studentUserId: student1UserId,
      assessmentId: assessment.id,
    });

    await expect(
      submitAttempt({
        studentUserId: student2UserId,
        attemptId: start.attemptId,
        answers: [
          {
            attemptQuestionId: start.questions[0]!.attemptQuestionId,
            answer: { selected: true },
          },
        ],
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  // ── 6. Grace period: <= 60s late accepted, > 60s late expired & CONFLICT ─
  it("accepts submission within 60s grace period and expires + rejects with CONFLICT after 60s", async () => {
    const assessment = await createPublishedFixedAssessment(
      [{ questionId: tfQId, orderIndex: 1, points: 2 }],
      { timeLimitMinutes: 10 },
    );

    // Case A: 30s past expiry (started 10m30s ago) -> accepted
    const startGrace = await startAttempt({
      studentUserId: student1UserId,
      assessmentId: assessment.id,
    });
    await prisma.assessmentAttempt.update({
      where: { id: startGrace.attemptId },
      data: { started_at: new Date(Date.now() - (10 * 60 + 30) * 1000) },
    });

    const graceRes = await submitAttempt({
      studentUserId: student1UserId,
      attemptId: startGrace.attemptId,
      answers: [
        {
          attemptQuestionId: startGrace.questions[0]!.attemptQuestionId,
          answer: { selected: true },
        },
      ],
    });
    expect(graceRes.status).toBe(ATTEMPT_STATUS.GRADED);
    expect(graceRes.score).toBe(2);

    // Case B: 90s past expiry (started 11m30s ago) -> closed as expired with submitted_at = expiresAt & CONFLICT
    const startLate = await startAttempt({
      studentUserId: student1UserId,
      assessmentId: assessment.id,
    });
    const lateStartAt = new Date(Date.now() - (11 * 60 + 30) * 1000);
    await prisma.assessmentAttempt.update({
      where: { id: startLate.attemptId },
      data: { started_at: lateStartAt },
    });

    await expect(
      submitAttempt({
        studentUserId: student1UserId,
        attemptId: startLate.attemptId,
        answers: [
          {
            attemptQuestionId: startLate.questions[0]!.attemptQuestionId,
            answer: { selected: true },
          },
        ],
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    const dbLate = await prisma.assessmentAttempt.findUnique({
      where: { id: startLate.attemptId },
    });
    expect(dbLate!.status).toBe(ATTEMPT_STATUS.EXPIRED);
    expect(dbLate!.submitted_at?.getTime()).toBe(
      lateStartAt.getTime() + 10 * 60_000,
    );
  });

  // ── 7. Unanswered question gets 0 points ─────────────────────────────────
  it("grades unanswered questions as 0 points and isCorrect = false", async () => {
    const assessment = await createPublishedFixedAssessment([
      { questionId: mcQId, orderIndex: 1, points: 2 },
      { questionId: tfQId, orderIndex: 2, points: 3 },
    ]);

    const start = await startAttempt({
      studentUserId: student1UserId,
      assessmentId: assessment.id,
    });
    const mcAqId = start.questions.find(
      (q) => q.questionId === mcQId,
    )!.attemptQuestionId;

    // Submit only MC, omit TF
    const res = await submitAttempt({
      studentUserId: student1UserId,
      attemptId: start.attemptId,
      answers: [{ attemptQuestionId: mcAqId, answer: { selectedOptionId: "a" } }],
    });

    expect(res.score).toBe(2);
    expect(res.maxScore).toBe(5);
    const tfOutcome = res.questions.find((q) => q.questionId === tfQId)!;
    expect(tfOutcome.pointsEarned).toBe(0);
    expect(tfOutcome.isCorrect).toBe(false);
    expect(tfOutcome.gradingStatus).toBe("AUTO_GRADED");
  });

  // ── 8. Foreign attemptQuestionId rejected with VALIDATION_ERROR ──────────
  it("rejects with VALIDATION_ERROR when attemptQuestionId does not belong to the attempt", async () => {
    const assessment = await createPublishedFixedAssessment([
      { questionId: tfQId, orderIndex: 1, points: 1 },
    ]);

    const start1 = await startAttempt({
      studentUserId: student1UserId,
      assessmentId: assessment.id,
    });
    const start2 = await startAttempt({
      studentUserId: student2UserId,
      assessmentId: assessment.id,
    });

    await expect(
      submitAttempt({
        studentUserId: student1UserId,
        attemptId: start1.attemptId,
        answers: [
          {
            attemptQuestionId: start2.questions[0]!.attemptQuestionId,
            answer: { selected: true },
          },
        ],
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    // Attempt 1 remains in_progress
    const dbAttempt = await prisma.assessmentAttempt.findUnique({
      where: { id: start1.attemptId },
    });
    expect(dbAttempt!.status).toBe(ATTEMPT_STATUS.IN_PROGRESS);
  });
});

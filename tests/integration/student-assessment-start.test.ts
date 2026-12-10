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
  NotFoundError,
  QuestionBankError,
} from "@/lib/question-bank/errors";
import { createQuestion } from "@/services/question-bank-service";
import {
  createAssessment,
  softDeleteAssessment,
  updateAssessment,
} from "@/services/assessment-service";
import { startAttempt } from "@/services/student-assessment-service";

const PREFIX = "__sastest__";

describe("student-assessment-service startAttempt integration (adaptive_learning)", () => {
  let instUserId: number;
  let activeStudentUserId: number;
  let unenrolledStudentUserId: number;
  let inactiveStudentUserId: number;

  let courseId: number;
  let levelId: number;
  let activeEnrollmentId: number;
  let inactiveEnrollmentId: number;

  let concept1Id: number;
  let concept2Id: number;

  // Questions owned by inst
  let q1Id: number; // true_false, easy, concept1 + concept2
  let q2Id: number; // multiple_choice, easy, concept1
  let q3Id: number; // true_false, medium, concept1
  let q4Id: number; // true_false, easy, concept2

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

    const activeStudent = await prisma.user.create({
      data: {
        name: `${PREFIX} Active Student`,
        username: `${PREFIX}active_st_${suffix}`,
        passwordHash: "hash",
        role: "STUDENT",
        emailVerified: true,
        student: { create: {} },
      },
    });
    activeStudentUserId = activeStudent.id;

    const unenrolledStudent = await prisma.user.create({
      data: {
        name: `${PREFIX} Unenrolled Student`,
        username: `${PREFIX}unenrolled_st_${suffix}`,
        passwordHash: "hash",
        role: "STUDENT",
        emailVerified: true,
        student: { create: {} },
      },
    });
    unenrolledStudentUserId = unenrolledStudent.id;

    const inactiveStudent = await prisma.user.create({
      data: {
        name: `${PREFIX} Inactive Student`,
        username: `${PREFIX}inactive_st_${suffix}`,
        passwordHash: "hash",
        role: "STUDENT",
        emailVerified: true,
        student: { create: {} },
      },
    });
    inactiveStudentUserId = inactiveStudent.id;

    const course = await prisma.course.create({
      data: { institution_id: instUserId, title: `${PREFIX} Course` },
    });
    courseId = course.id;

    const level = await prisma.courseLevel.create({
      data: {
        course_id: courseId,
        level_number: 1,
        title: `${PREFIX} Level 1`,
      },
    });
    levelId = level.id;

    const activeEnrollment = await prisma.courseEnrollment.create({
      data: {
        institution_id: instUserId,
        course_id: courseId,
        student_id: activeStudentUserId,
        status: "active",
      },
    });
    activeEnrollmentId = activeEnrollment.id;

    const inactiveEnrollment = await prisma.courseEnrollment.create({
      data: {
        institution_id: instUserId,
        course_id: courseId,
        student_id: inactiveStudentUserId,
        status: "dropped",
      },
    });
    inactiveEnrollmentId = inactiveEnrollment.id;

    concept1Id = (
      await prisma.concept.create({
        data: {
          course_id: courseId,
          name: `${PREFIX} Concept 1`,
          code: `SAS_C1_${suffix}`,
        },
      })
    ).id;

    concept2Id = (
      await prisma.concept.create({
        data: {
          course_id: courseId,
          name: `${PREFIX} Concept 2`,
          code: `SAS_C2_${suffix}`,
        },
      })
    ).id;

    const instActor = { userId: instUserId, role: "INSTITUTION" as const };

    const q1 = await createQuestion(instActor, {
      type: "true_false",
      difficulty: "easy",
      prompt: `${PREFIX} Q1`,
      displayData: {},
      answerKey: { correct: true },
      concepts: [
        { conceptId: concept1Id, isPrimary: true },
        { conceptId: concept2Id, isPrimary: false },
      ],
    });
    q1Id = q1.id;
    createdQuestionIds.push(q1Id);

    const q2 = await createQuestion(instActor, {
      type: "multiple_choice",
      difficulty: "easy",
      prompt: `${PREFIX} Q2`,
      displayData: {
        options: [
          { id: "a", label: "Option A" },
          { id: "b", label: "Option B" },
          { id: "c", label: "Option C" },
        ],
        shuffleable: true,
      },
      answerKey: { correctOptionId: "a" },
      concepts: [{ conceptId: concept1Id, isPrimary: true }],
    });
    q2Id = q2.id;
    createdQuestionIds.push(q2Id);

    const q3 = await createQuestion(instActor, {
      type: "true_false",
      difficulty: "medium",
      prompt: `${PREFIX} Q3`,
      displayData: {},
      answerKey: { correct: false },
      concepts: [{ conceptId: concept1Id, isPrimary: true }],
    });
    q3Id = q3.id;
    createdQuestionIds.push(q3Id);

    const q4 = await createQuestion(instActor, {
      type: "true_false",
      difficulty: "easy",
      prompt: `${PREFIX} Q4`,
      displayData: {},
      answerKey: { correct: true },
      concepts: [{ conceptId: concept2Id, isPrimary: true }],
    });
    q4Id = q4.id;
    createdQuestionIds.push(q4Id);
  });

  afterAll(async () => {
    try {
      if (createdAssessmentIds.length > 0) {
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
      const enrollmentIds = [activeEnrollmentId, inactiveEnrollmentId].filter(
        Boolean,
      );
      if (enrollmentIds.length > 0) {
        await prisma.courseEnrollment.deleteMany({
          where: { id: { in: enrollmentIds } },
        });
      }
      const conceptIds = [concept1Id, concept2Id].filter(Boolean);
      if (conceptIds.length > 0) {
        await prisma.concept.deleteMany({ where: { id: { in: conceptIds } } });
      }
      if (levelId) {
        await prisma.courseLevel.deleteMany({ where: { id: levelId } });
      }
      if (courseId) {
        await prisma.course.deleteMany({ where: { id: courseId } });
      }
      const userIds = [
        activeStudentUserId,
        unenrolledStudentUserId,
        inactiveStudentUserId,
        instUserId,
      ].filter(Boolean);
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
    overrides: Partial<Parameters<typeof createAssessment>[1]> = {},
  ) {
    const instActor = { userId: instUserId, role: "INSTITUTION" as const };
    const created = await createAssessment(instActor, {
      courseId,
      levelId,
      type: "short_quiz",
      title: `${PREFIX} Quiz ${Date.now()}`,
      selectionMode: "fixed",
      passingScore: 0.7,
      timeLimitMinutes: 20,
      maxAttempts: 2,
      allowRetake: true,
      shuffleQuestions: false,
      shuffleOptions: true,
      fixedQuestions: [
        { questionId: q1Id, orderIndex: 1, points: 2 },
        { questionId: q2Id, orderIndex: 2, points: 3 },
      ],
      ...overrides,
    });
    createdAssessmentIds.push(created.id);
    await updateAssessment(instActor, created.id, { isPublished: true });
    return created;
  }

  // ── 1 & 2. Active student starts published fixed assessment & resumes ────
  it("starts a published fixed assessment, creates AttemptQuestion rows, and resumes in-progress attempt", async () => {
    const assessment = await createPublishedAssessment();

    const first = await startAttempt({
      studentUserId: activeStudentUserId,
      assessmentId: assessment.id,
    });

    expect(first.resumed).toBe(false);
    expect(first.attemptNumber).toBe(1);
    expect(first.timeLimitMinutes).toBe(20);
    expect(first.expiresAt).not.toBeNull();
    expect(first.maxScore).toBe(5);
    expect(first.questions).toHaveLength(2);
    expect(first.questions[0]!.questionId).toBe(q1Id);
    expect(first.questions[1]!.questionId).toBe(q2Id);

    // Ensure no answer key is exposed
    const mcDisplay = first.questions[1]!.displayData as Record<
      string,
      unknown
    >;
    expect(Array.isArray(mcDisplay.options)).toBe(true);
    expect(mcDisplay).not.toHaveProperty("correctOptionId");

    // Verify DB records
    const dbAttempt = await prisma.assessmentAttempt.findUnique({
      where: { id: first.attemptId },
      include: { attemptQuestions: { orderBy: { order_index: "asc" } } },
    });
    expect(dbAttempt).not.toBeNull();
    expect(dbAttempt!.status).toBe("in_progress");
    expect(dbAttempt!.enrollment_id).toBe(activeEnrollmentId);
    expect(dbAttempt!.attemptQuestions).toHaveLength(2);
    expect(dbAttempt!.attemptQuestions.map((aq) => aq.order_index)).toEqual([
      1, 2,
    ]);

    // 2. Resume within time limit returns the same attempt without creating a new one
    const second = await startAttempt({
      studentUserId: activeStudentUserId,
      assessmentId: assessment.id,
    });

    expect(second.resumed).toBe(true);
    expect(second.attemptId).toBe(first.attemptId);
    expect(second.attemptNumber).toBe(1);

    const attemptCount = await prisma.assessmentAttempt.count({
      where: {
        assessment_id: assessment.id,
        student_id: activeStudentUserId,
      },
    });
    expect(attemptCount).toBe(1);
  });

  // ── 3. Expired in-progress attempt is closed and handled by limits/wait ──
  it("marks an expired in-progress attempt as expired and enforces max_attempts / retake rules", async () => {
    const assessment = await createPublishedAssessment({
      timeLimitMinutes: 10,
      allowRetake: true,
      maxAttempts: 2,
      retakeWaitHours: null,
    });

    const first = await startAttempt({
      studentUserId: activeStudentUserId,
      assessmentId: assessment.id,
    });

    const expiredStart = new Date(Date.now() - 15 * 60_000);
    await prisma.assessmentAttempt.update({
      where: { id: first.attemptId },
      data: { started_at: expiredStart },
    });

    // Allowed to start attempt 2 because maxAttempts is 2 and no wait hours
    const second = await startAttempt({
      studentUserId: activeStudentUserId,
      assessmentId: assessment.id,
    });

    expect(second.resumed).toBe(false);
    expect(second.attemptId).not.toBe(first.attemptId);
    expect(second.attemptNumber).toBe(2);

    const closedFirst = await prisma.assessmentAttempt.findUnique({
      where: { id: first.attemptId },
    });
    expect(closedFirst!.status).toBe("expired");
    expect(closedFirst!.submitted_at?.getTime()).toBe(
      expiredStart.getTime() + 10 * 60_000,
    );

    // Expire attempt 2 as well -> now maxAttempts (2) is reached, must reject with CONFLICT
    await prisma.assessmentAttempt.update({
      where: { id: second.attemptId },
      data: { started_at: new Date(Date.now() - 15 * 60_000) },
    });

    await expect(
      startAttempt({
        studentUserId: activeStudentUserId,
        assessmentId: assessment.id,
      }),
    ).rejects.toMatchObject({
      name: "QuestionBankError",
      code: "CONFLICT",
    });

    const closedSecond = await prisma.assessmentAttempt.findUnique({
      where: { id: second.attemptId },
    });
    expect(closedSecond!.status).toBe("expired");
  });

  // ── 4. Max attempts limit ────────────────────────────────────────────────
  it("rejects with CONFLICT when max_attempts is reached", async () => {
    const assessment = await createPublishedAssessment({
      allowRetake: true,
      maxAttempts: 2,
      retakeWaitHours: null,
    });

    const a1 = await startAttempt({
      studentUserId: activeStudentUserId,
      assessmentId: assessment.id,
    });
    await prisma.assessmentAttempt.update({
      where: { id: a1.attemptId },
      data: { status: "submitted", submitted_at: new Date() },
    });

    const a2 = await startAttempt({
      studentUserId: activeStudentUserId,
      assessmentId: assessment.id,
    });
    await prisma.assessmentAttempt.update({
      where: { id: a2.attemptId },
      data: { status: "submitted", submitted_at: new Date() },
    });

    await expect(
      startAttempt({
        studentUserId: activeStudentUserId,
        assessmentId: assessment.id,
      }),
    ).rejects.toBeInstanceOf(QuestionBankError);

    await expect(
      startAttempt({
        studentUserId: activeStudentUserId,
        assessmentId: assessment.id,
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  // ── 5. Retake wait hours ─────────────────────────────────────────────────
  it("enforces retake_wait_hours before allowing a new attempt and allows after wait elapses", async () => {
    const assessment = await createPublishedAssessment({
      allowRetake: true,
      maxAttempts: 3,
      retakeWaitHours: 2,
    });

    const a1 = await startAttempt({
      studentUserId: activeStudentUserId,
      assessmentId: assessment.id,
    });

    // Submitted 30 minutes ago (< 2 hours)
    await prisma.assessmentAttempt.update({
      where: { id: a1.attemptId },
      data: {
        status: "submitted",
        submitted_at: new Date(Date.now() - 30 * 60_000),
      },
    });

    await expect(
      startAttempt({
        studentUserId: activeStudentUserId,
        assessmentId: assessment.id,
      }),
    ).rejects.toMatchObject({
      code: "CONFLICT",
      details: expect.objectContaining({ reason: "RETAKE_WAIT" }),
    });

    // Move submitted_at to 3 hours ago (> 2 hours)
    await prisma.assessmentAttempt.update({
      where: { id: a1.attemptId },
      data: {
        submitted_at: new Date(Date.now() - 3 * 3_600_000),
      },
    });

    const a2 = await startAttempt({
      studentUserId: activeStudentUserId,
      assessmentId: assessment.id,
    });
    expect(a2.resumed).toBe(false);
    expect(a2.attemptNumber).toBe(2);
  });

  // ── 6. Disallow retake when allow_retake is false ────────────────────────
  it("rejects a second attempt when allow_retake is false", async () => {
    const assessment = await createPublishedAssessment({
      allowRetake: false,
      maxAttempts: null,
    });

    const a1 = await startAttempt({
      studentUserId: activeStudentUserId,
      assessmentId: assessment.id,
    });
    await prisma.assessmentAttempt.update({
      where: { id: a1.attemptId },
      data: { status: "submitted", submitted_at: new Date() },
    });

    await expect(
      startAttempt({
        studentUserId: activeStudentUserId,
        assessmentId: assessment.id,
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  // ── 7 & 8. Enrollment guards (unenrolled & non-active status) ────────────
  it("rejects with FORBIDDEN for unenrolled student or non-active enrollment", async () => {
    const assessment = await createPublishedAssessment();

    await expect(
      startAttempt({
        studentUserId: unenrolledStudentUserId,
        assessmentId: assessment.id,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    await expect(
      startAttempt({
        studentUserId: inactiveStudentUserId,
        assessmentId: assessment.id,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    // No attempts created for either student
    const count = await prisma.assessmentAttempt.count({
      where: {
        assessment_id: assessment.id,
        student_id: { in: [unenrolledStudentUserId, inactiveStudentUserId] },
      },
    });
    expect(count).toBe(0);
  });

  // ── 9. Unpublished, soft-deleted, or missing assessment ──────────────────
  it("rejects with NOT_FOUND for unpublished, deleted, or non-existent assessments", async () => {
    const instActor = { userId: instUserId, role: "INSTITUTION" as const };
    const unpublished = await createAssessment(instActor, {
      courseId,
      levelId,
      type: "short_quiz",
      title: `${PREFIX} Unpublished`,
      selectionMode: "fixed",
      passingScore: 0.7,
      fixedQuestions: [{ questionId: q1Id, orderIndex: 1, points: 1 }],
    });
    createdAssessmentIds.push(unpublished.id);

    await expect(
      startAttempt({
        studentUserId: activeStudentUserId,
        assessmentId: unpublished.id,
      }),
    ).rejects.toBeInstanceOf(NotFoundError);

    await expect(
      startAttempt({
        studentUserId: activeStudentUserId,
        assessmentId: 999_999_999,
      }),
    ).rejects.toBeInstanceOf(NotFoundError);

    const publishedThenDeleted = await createPublishedAssessment();
    await softDeleteAssessment(instActor, publishedThenDeleted.id);

    await expect(
      startAttempt({
        studentUserId: activeStudentUserId,
        assessmentId: publishedThenDeleted.id,
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  // ── 10. Random rules without duplicate questions ─────────────────────────
  it("draws required count from course concepts without duplicate questions in random mode", async () => {
    const assessment = await createPublishedAssessment({
      selectionMode: "random",
      fixedQuestions: [],
      randomRules: [
        {
          conceptId: concept1Id,
          questionCount: 2,
          pointsPerQuestion: 2,
        },
        {
          conceptId: concept2Id,
          questionCount: 1,
          pointsPerQuestion: 3,
        },
      ],
    });

    const attempt = await startAttempt({
      studentUserId: activeStudentUserId,
      assessmentId: assessment.id,
    });

    expect(attempt.questions).toHaveLength(3);
    expect(attempt.maxScore).toBe(7);

    const pickedIds = attempt.questions.map((q) => q.questionId);
    expect(new Set(pickedIds).size).toBe(3);

    // Every picked question must belong to this course's concepts
    const validIds = new Set([q1Id, q2Id, q3Id, q4Id]);
    for (const id of pickedIds) {
      expect(validIds.has(id)).toBe(true);
    }

    const dbAttemptQuestions = await prisma.attemptQuestion.findMany({
      where: { attempt_id: attempt.attemptId },
    });
    expect(dbAttemptQuestions).toHaveLength(3);
  });

  // ── 11. Failed calls & startAttempt do not mutate unrelated tables ───────
  it("does not mutate CourseEnrollment or leave orphan rows on rejected calls", async () => {
    const assessment = await createPublishedAssessment({
      allowRetake: false,
    });

    const enrollmentBefore = await prisma.courseEnrollment.findUnique({
      where: { id: activeEnrollmentId },
    });

    const ok = await startAttempt({
      studentUserId: activeStudentUserId,
      assessmentId: assessment.id,
    });
    await prisma.assessmentAttempt.update({
      where: { id: ok.attemptId },
      data: { status: "submitted", submitted_at: new Date() },
    });

    // Rejected second attempt
    await expect(
      startAttempt({
        studentUserId: activeStudentUserId,
        assessmentId: assessment.id,
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    const enrollmentAfter = await prisma.courseEnrollment.findUnique({
      where: { id: activeEnrollmentId },
    });
    expect(enrollmentAfter).toEqual(enrollmentBefore);

    const attemptsCount = await prisma.assessmentAttempt.count({
      where: { assessment_id: assessment.id },
    });
    expect(attemptsCount).toBe(1);
  });

  // ── 3b. Expired attempt + retake_wait_hours ──────────────────────────────
  it("enforces retake_wait_hours after closing an expired in-progress attempt", async () => {
    const assessment = await createPublishedAssessment({
      timeLimitMinutes: 10,
      allowRetake: true,
      maxAttempts: 3,
      retakeWaitHours: 2,
    });

    const first = await startAttempt({
      studentUserId: activeStudentUserId,
      assessmentId: assessment.id,
    });

    // Expired 5 minutes ago (started 15 minutes ago with 10 min limit -> submitted_at = 5 min ago < 2h wait)
    await prisma.assessmentAttempt.update({
      where: { id: first.attemptId },
      data: { started_at: new Date(Date.now() - 15 * 60_000) },
    });

    await expect(
      startAttempt({
        studentUserId: activeStudentUserId,
        assessmentId: assessment.id,
      }),
    ).rejects.toMatchObject({
      code: "CONFLICT",
      details: expect.objectContaining({ reason: "RETAKE_WAIT" }),
    });

    const closedFirst = await prisma.assessmentAttempt.findUnique({
      where: { id: first.attemptId },
    });
    expect(closedFirst!.status).toBe("expired");
  });

  // ── 11b. Missing student profile / invalid studentUserId ─────────────────
  it("rejects with FORBIDDEN when studentUserId has no Student record without mutating tables", async () => {
    const assessment = await createPublishedAssessment();

    await expect(
      startAttempt({
        studentUserId: instUserId,
        assessmentId: assessment.id,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    const attemptsCount = await prisma.assessmentAttempt.count({
      where: { assessment_id: assessment.id },
    });
    expect(attemptsCount).toBe(0);
  });

  // ── Assumption (d): Institution-affiliated instructor & owner_user_id ────
  it("allows startAttempt to draw questions created by an institution-affiliated instructor in course concepts", async () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const affInstr = await prisma.user.create({
      data: {
        name: `${PREFIX} Affiliated Instr`,
        username: `${PREFIX}aff_${suffix}`,
        passwordHash: "hash",
        role: "INSTRUCTOR",
        emailVerified: true,
        instructor: {
          create: {
            instructorType: "INSTITUTIONAL",
            institutionId: instUserId,
          },
        },
      },
    });

    const conceptOnlyAffId = (
      await prisma.concept.create({
        data: {
          course_id: courseId,
          name: `${PREFIX} Aff Concept`,
          code: `SAS_AFF_${suffix}`,
        },
      })
    ).id;

    let affQuestionId = 0;
    try {
      const affQ = await createQuestion(
        { userId: affInstr.id, role: "INSTRUCTOR" },
        {
          type: "true_false",
          difficulty: "easy",
          prompt: `${PREFIX} Affiliated Q`,
          displayData: {},
          answerKey: { correct: true },
          concepts: [{ conceptId: conceptOnlyAffId, isPrimary: true }],
        },
      );
      affQuestionId = affQ.id;

      // Affiliated instructor's question gets owner_user_id = instUserId via resolveEffectiveOwnerId
      const dbQ = await prisma.question.findUnique({
        where: { id: affQuestionId },
        select: { owner_user_id: true },
      });
      expect(dbQ!.owner_user_id).toBe(instUserId);

      const assessment = await createPublishedAssessment({
        selectionMode: "random",
        fixedQuestions: [],
        randomRules: [
          {
            conceptId: conceptOnlyAffId,
            questionCount: 1,
            pointsPerQuestion: 2,
          },
        ],
      });

      const attempt = await startAttempt({
        studentUserId: activeStudentUserId,
        assessmentId: assessment.id,
      });

      expect(attempt.questions).toHaveLength(1);
      expect(attempt.questions[0]!.questionId).toBe(affQuestionId);
    } finally {
      if (affQuestionId) {
        await prisma.attemptQuestion.deleteMany({
          where: { question_id: affQuestionId },
        });
        await prisma.question.updateMany({
          where: { id: affQuestionId },
          data: { current_version_id: null },
        });
        await prisma.questionConcept.deleteMany({
          where: { question_id: affQuestionId },
        });
        await prisma.questionVersion.deleteMany({
          where: { question_id: affQuestionId },
        });
        await prisma.question.deleteMany({ where: { id: affQuestionId } });
      }
      await prisma.concept.deleteMany({ where: { id: conceptOnlyAffId } });
      await prisma.user.deleteMany({ where: { id: affInstr.id } });
    }
  });

  // Random rules must filter by assessment effective owner_user_id
  // matching validatePublishReadiness in assessment-service.ts.
  it("filters random selection by assessment owner_user_id and never draws another owner's question", async () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const otherInstr = await prisma.user.create({
      data: {
        name: `${PREFIX} Other Indep Instr`,
        username: `${PREFIX}other_${suffix}`,
        passwordHash: "hash",
        role: "INSTRUCTOR",
        emailVerified: true,
        instructor: { create: { instructorType: "INDEPENDENT" } },
      },
    });

    const sharedConceptId = (
      await prisma.concept.create({
        data: {
          course_id: courseId,
          name: `${PREFIX} Shared Concept`,
          code: `SAS_SH_${suffix}`,
        },
      })
    ).id;

    let instQId = 0;
    let otherQId = 0;
    let otherCourseId = 0;
    let otherConceptId = 0;
    try {
      const otherCourse = await prisma.course.create({
        data: { instructor_id: otherInstr.id, title: `${PREFIX} Other Course` },
      });
      otherCourseId = otherCourse.id;
      const otherConcept = await prisma.concept.create({
        data: {
          course_id: otherCourseId,
          name: `${PREFIX} Other Concept`,
          code: `SAS_OC_${suffix}`,
        },
      });
      otherConceptId = otherConcept.id;

      const instQ = await createQuestion(
        { userId: instUserId, role: "INSTITUTION" },
        {
          type: "true_false",
          difficulty: "easy",
          prompt: `${PREFIX} Inst Owned Q`,
          displayData: {},
          answerKey: { correct: true },
          concepts: [{ conceptId: sharedConceptId, isPrimary: true }],
        },
      );
      instQId = instQ.id;

      const otherQ = await createQuestion(
        { userId: otherInstr.id, role: "INSTRUCTOR" },
        {
          type: "true_false",
          difficulty: "easy",
          prompt: `${PREFIX} Other Owned Q`,
          displayData: {},
          answerKey: { correct: false },
          concepts: [{ conceptId: otherConceptId, isPrimary: true }],
        },
      );
      otherQId = otherQ.id;

      // Link otherQ to sharedConceptId in DB so it shares the concept but has a different owner_user_id
      await prisma.questionConcept.create({
        data: {
          question_id: otherQId,
          concept_id: sharedConceptId,
          is_primary: false,
        },
      });

      // Publish assessment requiring 1 question (instQ satisfies validatePublishReadiness)
      const assessment = await createPublishedAssessment({
        selectionMode: "random",
        fixedQuestions: [],
        randomRules: [
          {
            conceptId: sharedConceptId,
            questionCount: 1,
            pointsPerQuestion: 1,
          },
        ],
      });

      // With both instQ and otherQ active, startAttempt must only draw instQ
      const attempt = await startAttempt({
        studentUserId: activeStudentUserId,
        assessmentId: assessment.id,
      });
      expect(attempt.questions).toHaveLength(1);
      expect(attempt.questions[0]!.questionId).toBe(instQId);
      expect(attempt.questions[0]!.questionId).not.toBe(otherQId);

      // Mark attempt submitted, then deactivate instQ so only otherQ remains active
      await prisma.assessmentAttempt.update({
        where: { id: attempt.attemptId },
        data: { status: "submitted", submitted_at: new Date() },
      });
      await prisma.question.update({
        where: { id: instQId },
        data: { is_active: false },
      });

      // Must reject with CONFLICT rather than drawing otherQ
      await expect(
        startAttempt({
          studentUserId: activeStudentUserId,
          assessmentId: assessment.id,
        }),
      ).rejects.toMatchObject({ code: "CONFLICT" });
    } finally {
      const qIds = [instQId, otherQId].filter(Boolean);
      if (qIds.length > 0) {
        await prisma.attemptQuestion.deleteMany({
          where: { question_id: { in: qIds } },
        });
        await prisma.question.updateMany({
          where: { id: { in: qIds } },
          data: { current_version_id: null },
        });
        await prisma.questionConcept.deleteMany({
          where: { question_id: { in: qIds } },
        });
        await prisma.questionVersion.deleteMany({
          where: { question_id: { in: qIds } },
        });
        await prisma.question.deleteMany({ where: { id: { in: qIds } } });
      }
      await prisma.concept.deleteMany({
        where: { id: { in: [sharedConceptId, otherConceptId].filter(Boolean) } },
      });
      if (otherCourseId) {
        await prisma.course.deleteMany({ where: { id: otherCourseId } });
      }
      await prisma.user.deleteMany({ where: { id: otherInstr.id } });
    }
  });
});

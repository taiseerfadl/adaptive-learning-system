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
import { ForbiddenError, NotFoundError } from "@/lib/question-bank/errors";
import { createQuestion } from "@/services/question-bank-service";
import {
  createAssessment,
  softDeleteAssessment,
  updateAssessment,
} from "@/services/assessment-service";
import {
  getStudentAssessment,
  listStudentAssessments,
  startAttempt,
  submitAttempt,
} from "@/services/student-assessment-service";

const PREFIX = "__salist__";

describe("student-assessment-service list & detail integration (adaptive_learning)", () => {
  let instUserId: number;
  let studentUserId: number;

  let activeCourseId: number;
  let droppedCourseId: number;
  let unenrolledCourseId: number;

  let activeEnrollmentId: number;
  let droppedEnrollmentId: number;

  let activeConceptId: number;
  let droppedConceptId: number;
  let unenrolledConceptId: number;

  let qActiveId: number;
  let qDroppedId: number;
  let qUnenrolledId: number;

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

    studentUserId = (
      await prisma.user.create({
        data: {
          name: `${PREFIX} Student`,
          username: `${PREFIX}student_${suffix}`,
          passwordHash: "hash",
          role: "STUDENT",
          emailVerified: true,
          student: { create: {} },
        },
      })
    ).id;

    activeCourseId = (
      await prisma.course.create({
        data: { institution_id: instUserId, title: `${PREFIX} Active Course` },
      })
    ).id;

    droppedCourseId = (
      await prisma.course.create({
        data: { institution_id: instUserId, title: `${PREFIX} Dropped Course` },
      })
    ).id;

    unenrolledCourseId = (
      await prisma.course.create({
        data: { institution_id: instUserId, title: `${PREFIX} Unenrolled Course` },
      })
    ).id;

    activeEnrollmentId = (
      await prisma.courseEnrollment.create({
        data: {
          institution_id: instUserId,
          course_id: activeCourseId,
          student_id: studentUserId,
          status: "active",
        },
      })
    ).id;

    droppedEnrollmentId = (
      await prisma.courseEnrollment.create({
        data: {
          institution_id: instUserId,
          course_id: droppedCourseId,
          student_id: studentUserId,
          status: "dropped",
        },
      })
    ).id;

    activeConceptId = (
      await prisma.concept.create({
        data: {
          course_id: activeCourseId,
          name: `${PREFIX} Active Concept`,
          code: `SAL_AC_${suffix}`,
        },
      })
    ).id;

    droppedConceptId = (
      await prisma.concept.create({
        data: {
          course_id: droppedCourseId,
          name: `${PREFIX} Dropped Concept`,
          code: `SAL_DC_${suffix}`,
        },
      })
    ).id;

    unenrolledConceptId = (
      await prisma.concept.create({
        data: {
          course_id: unenrolledCourseId,
          name: `${PREFIX} Unenrolled Concept`,
          code: `SAL_UC_${suffix}`,
        },
      })
    ).id;

    const instActor = { userId: instUserId, role: "INSTITUTION" as const };

    qActiveId = (
      await createQuestion(instActor, {
        type: "true_false",
        difficulty: "easy",
        prompt: `${PREFIX} Secret Question Prompt`,
        displayData: {},
        answerKey: { correct: true },
        explanation: `${PREFIX} Secret Explanation`,
        concepts: [{ conceptId: activeConceptId, isPrimary: true }],
      })
    ).id;
    createdQuestionIds.push(qActiveId);

    qDroppedId = (
      await createQuestion(instActor, {
        type: "true_false",
        difficulty: "easy",
        prompt: `${PREFIX} Dropped Q`,
        displayData: {},
        answerKey: { correct: true },
        concepts: [{ conceptId: droppedConceptId, isPrimary: true }],
      })
    ).id;
    createdQuestionIds.push(qDroppedId);

    qUnenrolledId = (
      await createQuestion(instActor, {
        type: "true_false",
        difficulty: "easy",
        prompt: `${PREFIX} Unenrolled Q`,
        displayData: {},
        answerKey: { correct: true },
        concepts: [{ conceptId: unenrolledConceptId, isPrimary: true }],
      })
    ).id;
    createdQuestionIds.push(qUnenrolledId);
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
      const enrollmentIds = [activeEnrollmentId, droppedEnrollmentId].filter(
        Boolean,
      );
      if (enrollmentIds.length > 0) {
        await prisma.courseEnrollment.deleteMany({
          where: { id: { in: enrollmentIds } },
        });
      }
      const conceptIds = [
        activeConceptId,
        droppedConceptId,
        unenrolledConceptId,
      ].filter(Boolean);
      if (conceptIds.length > 0) {
        await prisma.concept.deleteMany({ where: { id: { in: conceptIds } } });
      }
      const courseIds = [
        activeCourseId,
        droppedCourseId,
        unenrolledCourseId,
      ].filter(Boolean);
      if (courseIds.length > 0) {
        await prisma.course.deleteMany({ where: { id: { in: courseIds } } });
      }
      const userIds = [studentUserId, instUserId].filter(Boolean);
      if (userIds.length > 0) {
        await prisma.user.deleteMany({ where: { id: { in: userIds } } });
      }
    } catch {
      // best-effort cleanup
    } finally {
      await prisma.$disconnect();
    }
  });

  async function makeAssessment(
    cId: number,
    qId: number,
    opts: {
      publish?: boolean;
      deleteAfter?: boolean;
      allowRetake?: boolean;
      maxAttempts?: number | null;
      retakeWaitHours?: number | null;
      timeLimitMinutes?: number | null;
      title?: string;
    } = {},
  ) {
    const instActor = { userId: instUserId, role: "INSTITUTION" as const };
    const created = await createAssessment(instActor, {
      courseId: cId,
      type: "short_quiz",
      title: opts.title ?? `${PREFIX} Quiz ${Date.now()}`,
      selectionMode: "fixed",
      passingScore: 0.7,
      timeLimitMinutes: opts.timeLimitMinutes ?? 20,
      allowRetake: opts.allowRetake ?? true,
      maxAttempts: opts.maxAttempts ?? 2,
      retakeWaitHours: opts.retakeWaitHours ?? null,
      fixedQuestions: [{ questionId: qId, orderIndex: 1, points: 2 }],
    });
    createdAssessmentIds.push(created.id);
    if (opts.publish !== false) {
      await updateAssessment(instActor, created.id, { isPublished: true });
    }
    if (opts.deleteAfter) {
      await softDeleteAssessment(instActor, created.id);
    }
    return created;
  }

  // ── 1. Visibility & all 5 states ─────────────────────────────────────────
  it("lists only published non-deleted assessments in active courses and computes all 5 states accurately", async () => {
    // Invisible assessments
    const unpublished = await makeAssessment(activeCourseId, qActiveId, {
      publish: false,
      title: `${PREFIX} Unpublished`,
    });
    const deleted = await makeAssessment(activeCourseId, qActiveId, {
      publish: true,
      deleteAfter: true,
      title: `${PREFIX} Deleted`,
    });
    const droppedCourseQuiz = await makeAssessment(droppedCourseId, qDroppedId, {
      publish: true,
      title: `${PREFIX} Dropped Course Quiz`,
    });
    const unenrolledCourseQuiz = await makeAssessment(
      unenrolledCourseId,
      qUnenrolledId,
      { publish: true, title: `${PREFIX} Unenrolled Course Quiz` },
    );

    // 1) available
    const availQuiz = await makeAssessment(activeCourseId, qActiveId, {
      title: `${PREFIX} Available`,
    });

    // 2) in_progress
    const inProgQuiz = await makeAssessment(activeCourseId, qActiveId, {
      title: `${PREFIX} InProgress`,
    });
    await startAttempt({
      studentUserId,
      assessmentId: inProgQuiz.id,
    });

    // 3) wait (failed attempt 1, allowRetake=true, retakeWaitHours=2)
    const waitQuiz = await makeAssessment(activeCourseId, qActiveId, {
      title: `${PREFIX} Wait`,
      allowRetake: true,
      maxAttempts: 3,
      retakeWaitHours: 2,
    });
    const waitStart = await startAttempt({
      studentUserId,
      assessmentId: waitQuiz.id,
    });
    await submitAttempt({
      studentUserId,
      attemptId: waitStart.attemptId,
      answers: [
        {
          attemptQuestionId: waitStart.questions[0]!.attemptQuestionId,
          answer: { selected: false },
        },
      ],
    });

    // 4) no_attempts_left (failed 1/1 with allowRetake=false)
    const noLeftQuiz = await makeAssessment(activeCourseId, qActiveId, {
      title: `${PREFIX} NoLeft`,
      allowRetake: false,
      maxAttempts: 1,
    });
    const noLeftStart = await startAttempt({
      studentUserId,
      assessmentId: noLeftQuiz.id,
    });
    await submitAttempt({
      studentUserId,
      attemptId: noLeftStart.attemptId,
      answers: [
        {
          attemptQuestionId: noLeftStart.questions[0]!.attemptQuestionId,
          answer: { selected: false },
        },
      ],
    });

    // 5) completed (passed)
    const completedQuiz = await makeAssessment(activeCourseId, qActiveId, {
      title: `${PREFIX} Completed`,
      allowRetake: true,
      maxAttempts: 2,
    });
    const compStart = await startAttempt({
      studentUserId,
      assessmentId: completedQuiz.id,
    });
    await submitAttempt({
      studentUserId,
      attemptId: compStart.attemptId,
      answers: [
        {
          attemptQuestionId: compStart.questions[0]!.attemptQuestionId,
          answer: { selected: true },
        },
      ],
    });

    const list = await listStudentAssessments(studentUserId);
    const byId = new Map(list.map((item) => [item.id, item]));

    // Excluded assessments must not appear
    expect(byId.has(unpublished.id)).toBe(false);
    expect(byId.has(deleted.id)).toBe(false);
    expect(byId.has(droppedCourseQuiz.id)).toBe(false);
    expect(byId.has(unenrolledCourseQuiz.id)).toBe(false);

    // Included assessments & states
    expect(byId.get(availQuiz.id)!.state).toBe("available");
    expect(byId.get(availQuiz.id)!.attemptCount).toBe(0);
    expect(byId.get(availQuiz.id)!.lastAttempt).toBeNull();
    expect(byId.get(availQuiz.id)!.courseTitle).toBe(`${PREFIX} Active Course`);

    expect(byId.get(inProgQuiz.id)!.state).toBe("in_progress");
    expect(byId.get(inProgQuiz.id)!.attemptCount).toBe(1);

    expect(byId.get(waitQuiz.id)!.state).toBe("wait");
    expect(byId.get(waitQuiz.id)!.availableAt).not.toBeNull();

    expect(byId.get(noLeftQuiz.id)!.state).toBe("no_attempts_left");
    expect(byId.get(noLeftQuiz.id)!.lastAttempt?.scorePercent).toBe(0);

    expect(byId.get(completedQuiz.id)!.state).toBe("completed");
    expect(byId.get(completedQuiz.id)!.lastAttempt?.scorePercent).toBe(100);

    // No answer_key, explanation, or question prompt leaked
    const serialized = JSON.stringify(list);
    expect(serialized).not.toContain("Secret Question Prompt");
    expect(serialized).not.toContain("Secret Explanation");
    expect(serialized).not.toContain("answerKey");
    expect(serialized).not.toContain("answer_key");
  });

  // ── 2. getStudentAssessment detail, enrollment & publish guards ──────────
  it("returns detail with questionCount, rejects unenrolled/inactive with FORBIDDEN, and leaks no secrets", async () => {
    const activeQuiz = await makeAssessment(activeCourseId, qActiveId, {
      title: `${PREFIX} Detail Active`,
    });
    const droppedQuiz = await makeAssessment(droppedCourseId, qDroppedId, {
      title: `${PREFIX} Detail Dropped`,
    });
    const unenrolledQuiz = await makeAssessment(
      unenrolledCourseId,
      qUnenrolledId,
      { title: `${PREFIX} Detail Unenrolled` },
    );
    const unpublishedQuiz = await makeAssessment(activeCourseId, qActiveId, {
      publish: false,
      title: `${PREFIX} Detail Unpublished`,
    });

    const detail = await getStudentAssessment(studentUserId, activeQuiz.id);
    expect(detail.id).toBe(activeQuiz.id);
    expect(detail.questionCount).toBe(1);
    expect(detail.state).toBe("available");
    expect(detail.courseTitle).toBe(`${PREFIX} Active Course`);

    const serialized = JSON.stringify(detail);
    expect(serialized).not.toContain("Secret Question Prompt");
    expect(serialized).not.toContain("Secret Explanation");
    expect(serialized).not.toContain("answer_key");

    await expect(
      getStudentAssessment(studentUserId, unenrolledQuiz.id),
    ).rejects.toBeInstanceOf(ForbiddenError);

    await expect(
      getStudentAssessment(studentUserId, droppedQuiz.id),
    ).rejects.toBeInstanceOf(ForbiddenError);

    await expect(
      getStudentAssessment(studentUserId, unpublishedQuiz.id),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

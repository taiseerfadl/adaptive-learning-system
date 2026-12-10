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
  NotFoundError,
  QuestionBankError,
  ValidationError,
} from "@/lib/question-bank/errors";
import { createQuestion } from "@/services/question-bank-service";
import {
  createAssessment,
  getAssessmentForAuthor,
  listAssessments,
  softDeleteAssessment,
  updateAssessment,
} from "@/services/assessment-service";

const PREFIX = "__astest__";

describe("assessment-service integration (adaptive_learning)", () => {
  let inst1UserId: number;
  let inst2UserId: number;
  let indepInstructorUserId: number;
  let studentUserId: number;

  let course1Id: number;
  let course1LevelId: number;
  let course2Id: number;
  let indepCourseId: number;

  let concept1Id: number;
  let concept2Id: number;
  let inst2ConceptId: number;
  let indepConceptId: number;

  // Questions owned by inst1
  let q1Id: number; // easy, true_false, concept1 + concept2 (tests DISTINCT!)
  let q2Id: number; // easy, true_false, concept1
  let q3Id: number; // medium, true_false, concept1
  let q4Id: number; // easy, true_false, concept2
  // Question owned by inst2
  let inst2QId: number;

  const createdQuestionIds: number[] = [];
  const createdAssessmentIds: number[] = [];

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

    // Courses
    const course1 = await prisma.course.create({
      data: { institution_id: inst1UserId, title: `${PREFIX} Course 1` },
    });
    course1Id = course1.id;

    const level1 = await prisma.courseLevel.create({
      data: {
        course_id: course1Id,
        level_number: 1,
        title: `${PREFIX} Level 1`,
      },
    });
    course1LevelId = level1.id;

    const course2 = await prisma.course.create({
      data: { institution_id: inst2UserId, title: `${PREFIX} Course 2` },
    });
    course2Id = course2.id;

    const indepCourse = await prisma.course.create({
      data: {
        instructor_id: indepInstructorUserId,
        title: `${PREFIX} Indep Course`,
      },
    });
    indepCourseId = indepCourse.id;

    // Concepts
    concept1Id = (
      await prisma.concept.create({
        data: {
          course_id: course1Id,
          name: `${PREFIX} Concept 1`,
          code: `AS_C1_${suffix}`,
        },
      })
    ).id;
    concept2Id = (
      await prisma.concept.create({
        data: {
          course_id: course1Id,
          name: `${PREFIX} Concept 2`,
          code: `AS_C2_${suffix}`,
        },
      })
    ).id;
    inst2ConceptId = (
      await prisma.concept.create({
        data: {
          course_id: course2Id,
          name: `${PREFIX} Inst2 Concept`,
          code: `AS_I2_${suffix}`,
        },
      })
    ).id;
    indepConceptId = (
      await prisma.concept.create({
        data: {
          course_id: indepCourseId,
          name: `${PREFIX} Indep Concept`,
          code: `AS_IND_${suffix}`,
        },
      })
    ).id;

    const inst1Actor = { userId: inst1UserId, role: "INSTITUTION" as const };
    const inst2Actor = { userId: inst2UserId, role: "INSTITUTION" as const };

    // q1 linked to BOTH concept1 and concept2 (tests DISTINCT counting)
    const q1 = await createQuestion(inst1Actor, {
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

    const q3 = await createQuestion(inst1Actor, {
      type: "true_false",
      difficulty: "medium",
      prompt: `${PREFIX} Q3`,
      displayData: {},
      answerKey: { correct: true },
      concepts: [{ conceptId: concept1Id, isPrimary: true }],
    });
    q3Id = q3.id;
    createdQuestionIds.push(q3Id);

    const q4 = await createQuestion(inst1Actor, {
      type: "true_false",
      difficulty: "easy",
      prompt: `${PREFIX} Q4`,
      displayData: {},
      answerKey: { correct: true },
      concepts: [{ conceptId: concept2Id, isPrimary: true }],
    });
    q4Id = q4.id;
    createdQuestionIds.push(q4Id);

    const qOther = await createQuestion(inst2Actor, {
      type: "true_false",
      difficulty: "easy",
      prompt: `${PREFIX} Inst2 Q`,
      displayData: {},
      answerKey: { correct: true },
      concepts: [{ conceptId: inst2ConceptId, isPrimary: true }],
    });
    inst2QId = qOther.id;
    createdQuestionIds.push(inst2QId);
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
      const conceptIds = [
        concept1Id,
        concept2Id,
        inst2ConceptId,
        indepConceptId,
      ].filter(Boolean);
      if (conceptIds.length > 0) {
        await prisma.concept.deleteMany({ where: { id: { in: conceptIds } } });
      }
      const levelIds = [course1LevelId].filter(Boolean);
      if (levelIds.length > 0) {
        await prisma.courseLevel.deleteMany({ where: { id: { in: levelIds } } });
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
    } catch {
      // best-effort cleanup
    } finally {
      await prisma.$disconnect();
    }
  });

  // ── 1. Creation for fixed, random, hybrid ─────────────────────────────────
  it("creates fixed, random, and hybrid assessments as unpublished", async () => {
    const inst1Actor = { userId: inst1UserId, role: "INSTITUTION" as const };

    const fixed = await createAssessment(inst1Actor, {
      courseId: course1Id,
      levelId: course1LevelId,
      type: "short_quiz",
      title: `${PREFIX} Fixed Quiz`,
      selectionMode: "fixed",
      passingScore: 0.7,
      timeLimitMinutes: 20,
      maxAttempts: 2,
      shuffleQuestions: true,
      shuffleOptions: true,
      fixedQuestions: [
        { questionId: q1Id, orderIndex: 1, points: 2 },
        { questionId: q2Id, orderIndex: 2, points: 3 },
      ],
    });
    createdAssessmentIds.push(fixed.id);
    expect(fixed.isPublished).toBe(false);
    expect(fixed.selectionMode).toBe("fixed");
    expect(fixed.fixedQuestions).toHaveLength(2);

    const random = await createAssessment(inst1Actor, {
      courseId: course1Id,
      type: "exam",
      title: `${PREFIX} Random Exam`,
      selectionMode: "random",
      randomRules: [
        {
          conceptId: concept1Id,
          difficulty: "easy",
          questionType: "true_false",
          questionCount: 2,
          pointsPerQuestion: 2,
        },
      ],
    });
    createdAssessmentIds.push(random.id);
    expect(random.isPublished).toBe(false);
    expect(random.selectionMode).toBe("random");
    expect(random.randomRules).toHaveLength(1);

    const hybrid = await createAssessment(inst1Actor, {
      courseId: course1Id,
      type: "adaptive_test",
      title: `${PREFIX} Hybrid Test`,
      selectionMode: "hybrid",
      fixedQuestions: [{ questionId: q3Id, orderIndex: 1, points: 5 }],
      randomRules: [
        {
          conceptId: concept2Id,
          difficulty: "easy",
          questionCount: 1,
          pointsPerQuestion: 2,
        },
      ],
    });
    createdAssessmentIds.push(hybrid.id);
    expect(hybrid.isPublished).toBe(false);
    expect(hybrid.selectionMode).toBe("hybrid");
    expect(hybrid.fixedQuestions).toHaveLength(1);
    expect(hybrid.randomRules).toHaveLength(1);
  });

  // ── 2. Owner isolation & foreign question rejection ───────────────────────
  it("enforces owner isolation and rejects questions from another owner", async () => {
    const inst1Actor = { userId: inst1UserId, role: "INSTITUTION" as const };
    const inst2Actor = { userId: inst2UserId, role: "INSTITUTION" as const };
    const indepActor = {
      userId: indepInstructorUserId,
      role: "INSTRUCTOR" as const,
    };

    // Creating in another owner's course -> NotFoundError
    await expect(
      createAssessment(inst2Actor, {
        courseId: course1Id,
        type: "short_quiz",
        title: `${PREFIX} Unauthorized`,
      }),
    ).rejects.toThrow(NotFoundError);

    // Using another owner's question -> ValidationError
    await expect(
      createAssessment(inst1Actor, {
        courseId: course1Id,
        type: "short_quiz",
        title: `${PREFIX} Foreign Q`,
        selectionMode: "fixed",
        fixedQuestions: [{ questionId: inst2QId, orderIndex: 1, points: 1 }],
      }),
    ).rejects.toThrow(ValidationError);

    // Get/Update/Delete by another owner -> NotFoundError
    const created = await createAssessment(indepActor, {
      courseId: indepCourseId,
      type: "placement_test",
      title: `${PREFIX} Indep Placement`,
    });
    createdAssessmentIds.push(created.id);

    await expect(
      getAssessmentForAuthor(inst1Actor, created.id),
    ).rejects.toThrow(NotFoundError);
    await expect(
      updateAssessment(inst1Actor, created.id, { title: "Hacked" }),
    ).rejects.toThrow(NotFoundError);
    await expect(
      softDeleteAssessment(inst1Actor, created.id),
    ).rejects.toThrow(NotFoundError);
  });

  // ── 3. Publish validation: single rule deficit & overlapping rules ────────
  it("rejects publishing when rule lacks questions or overlapping rules exceed distinct pool", async () => {
    const inst1Actor = { userId: inst1UserId, role: "INSTITUTION" as const };

    // Rule needs 3 easy questions in concept1, only 2 exist (q1, q2)
    const deficit = await createAssessment(inst1Actor, {
      courseId: course1Id,
      type: "short_quiz",
      title: `${PREFIX} Deficit Quiz`,
      selectionMode: "random",
      randomRules: [
        {
          conceptId: concept1Id,
          difficulty: "easy",
          questionCount: 3,
          pointsPerQuestion: 1,
        },
      ],
    });
    createdAssessmentIds.push(deficit.id);

    await expect(
      updateAssessment(inst1Actor, deficit.id, { isPublished: true }),
    ).rejects.toThrow(/القاعدة رقم 1/);

    // Overlap check: concept1 easy={q1,q2} (2), concept2 easy={q1,q4} (2).
    // Union of both is {q1,q2,q4} = 3 distinct questions!
    // Requesting 2 from concept1 easy + 2 from concept2 easy = 4 > 3 -> rejected!
    const overlap = await createAssessment(inst1Actor, {
      courseId: course1Id,
      type: "exam",
      title: `${PREFIX} Overlap Exam`,
      selectionMode: "random",
      randomRules: [
        {
          conceptId: concept1Id,
          difficulty: "easy",
          questionCount: 2,
          pointsPerQuestion: 1,
        },
        {
          conceptId: concept2Id,
          difficulty: "easy",
          questionCount: 2,
          pointsPerQuestion: 1,
        },
      ],
    });
    createdAssessmentIds.push(overlap.id);

    await expect(
      updateAssessment(inst1Actor, overlap.id, { isPublished: true }),
    ).rejects.toThrow(/القواعد المتعارضة/);

    // Hybrid exclusion check: course1 has 4 questions total (q1,q2,q3,q4).
    // If q1 is fixed, only 3 remain in the course pool -> rule with conceptId=null asking for 4 fails!
    const hybridOverlap = await createAssessment(inst1Actor, {
      courseId: course1Id,
      type: "exam",
      title: `${PREFIX} Hybrid Pool Check`,
      selectionMode: "hybrid",
      fixedQuestions: [{ questionId: q1Id, orderIndex: 1, points: 2 }],
      randomRules: [
        {
          conceptId: null,
          questionCount: 4,
          pointsPerQuestion: 1,
        },
      ],
    });
    createdAssessmentIds.push(hybridOverlap.id);

    await expect(
      updateAssessment(inst1Actor, hybridOverlap.id, { isPublished: true }),
    ).rejects.toThrow(/القاعدة رقم 1/);
  });

  // ── 4. Attempt lock & soft delete rules ───────────────────────────────────
  it("locks structural edits after an attempt and blocks deleting published assessment with attempts", async () => {
    const inst1Actor = { userId: inst1UserId, role: "INSTITUTION" as const };

    const assessment = await createAssessment(inst1Actor, {
      courseId: course1Id,
      type: "short_quiz",
      title: `${PREFIX} Locked Quiz`,
      selectionMode: "fixed",
      fixedQuestions: [{ questionId: q1Id, orderIndex: 1, points: 5 }],
    });
    createdAssessmentIds.push(assessment.id);

    const published = await updateAssessment(inst1Actor, assessment.id, {
      isPublished: true,
    });
    expect(published.isPublished).toBe(true);

    // Record an attempt directly in DB
    await prisma.assessmentAttempt.create({
      data: {
        assessment_id: assessment.id,
        student_id: studentUserId,
        attempt_number: 1,
      },
    });

    // Locked fields -> 409 CONFLICT
    try {
      await updateAssessment(inst1Actor, assessment.id, {
        fixedQuestions: [{ questionId: q2Id, orderIndex: 1, points: 5 }],
      });
      throw new Error("Expected CONFLICT");
    } catch (err) {
      expect(err).toBeInstanceOf(QuestionBankError);
      expect((err as QuestionBankError).code).toBe("CONFLICT");
      expect((err as QuestionBankError).statusCode).toBe(409);
    }

    await expect(
      updateAssessment(inst1Actor, assessment.id, { type: "exam" }),
    ).rejects.toThrow(QuestionBankError);

    // Soft delete while published & has attempts -> 409 CONFLICT
    await expect(
      softDeleteAssessment(inst1Actor, assessment.id),
    ).rejects.toThrow(QuestionBankError);

    // Allowed edits: title, description, timeLimitMinutes, isPublished: false
    const updated = await updateAssessment(inst1Actor, assessment.id, {
      title: `${PREFIX} Locked Quiz Renamed`,
      description: "Updated desc",
      timeLimitMinutes: 45,
      isPublished: false,
    });
    expect(updated.title).toBe(`${PREFIX} Locked Quiz Renamed`);
    expect(updated.timeLimitMinutes).toBe(45);
    expect(updated.isPublished).toBe(false);

    // Now unpublished -> soft delete succeeds
    const deleted = await softDeleteAssessment(inst1Actor, assessment.id);
    expect(deleted.deletedAt).toBeTruthy();

    await expect(
      getAssessmentForAuthor(inst1Actor, assessment.id),
    ).rejects.toThrow(NotFoundError);
  });

  // ── 5. listAssessments with filters & includeDeleted ──────────────────────
  it("lists assessments with filters and includeDeleted", async () => {
    const inst1Actor = { userId: inst1UserId, role: "INSTITUTION" as const };

    const activeExams = await listAssessments(inst1Actor, {
      courseId: course1Id,
      type: "exam",
      isPublished: false,
    });
    expect(activeExams.items.length).toBeGreaterThanOrEqual(1);
    for (const item of activeExams.items) {
      expect(item.courseId).toBe(course1Id);
      expect(item.type).toBe("exam");
      expect(item.isPublished).toBe(false);
      expect(item.deletedAt).toBeNull();
    }

    const withDeleted = await listAssessments(inst1Actor, {
      courseId: course1Id,
      includeDeleted: true,
    });
    expect(withDeleted.items.some((i) => i.deletedAt !== null)).toBe(true);
  });

  // ── 6. Retake policy (allowRetake & retakeWaitHours) ──────────────────────
  it("stores, updates, and locks allowRetake and retakeWaitHours after an attempt", async () => {
    const inst1Actor = { userId: inst1UserId, role: "INSTITUTION" as const };

    // Create with allowRetake=false forces retakeWaitHours=null
    const noRetake = await createAssessment(inst1Actor, {
      courseId: course1Id,
      type: "short_quiz",
      title: `${PREFIX} No Retake Quiz`,
      allowRetake: false,
      retakeWaitHours: 24,
      fixedQuestions: [{ questionId: q1Id, orderIndex: 1, points: 5 }],
    });
    createdAssessmentIds.push(noRetake.id);
    expect(noRetake.allowRetake).toBe(false);
    expect(noRetake.retakeWaitHours).toBeNull();

    // Update to allowRetake=true with retakeWaitHours=12
    const enabled = await updateAssessment(inst1Actor, noRetake.id, {
      allowRetake: true,
      retakeWaitHours: 12,
      maxAttempts: 3,
      isPublished: true,
    });
    expect(enabled.allowRetake).toBe(true);
    expect(enabled.retakeWaitHours).toBe(12);
    expect(enabled.maxAttempts).toBe(3);

    // Toggling allowRetake=false clears retakeWaitHours to null
    const disabledAgain = await updateAssessment(inst1Actor, noRetake.id, {
      allowRetake: false,
    });
    expect(disabledAgain.allowRetake).toBe(false);
    expect(disabledAgain.retakeWaitHours).toBeNull();

    // Record an attempt -> allowRetake & retakeWaitHours are locked (409 CONFLICT)
    await prisma.assessmentAttempt.create({
      data: {
        assessment_id: noRetake.id,
        student_id: studentUserId,
        attempt_number: 1,
      },
    });

    await expect(
      updateAssessment(inst1Actor, noRetake.id, { allowRetake: true }),
    ).rejects.toThrow(QuestionBankError);

    await expect(
      updateAssessment(inst1Actor, noRetake.id, { retakeWaitHours: 6 }),
    ).rejects.toThrow(QuestionBankError);
  });
});

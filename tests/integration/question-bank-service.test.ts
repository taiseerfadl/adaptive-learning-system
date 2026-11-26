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
  ValidationError,
} from "@/lib/question-bank/errors";
import { toStudentSafeQuestion } from "@/lib/question-bank/sanitize";
import {
  createQuestion,
  getQuestionForAuthor,
  resolveEffectiveOwnerId,
} from "@/services/question-bank-service";

const PREFIX = "__qbtest__";

describe("question-bank-service integration (adaptive_learning)", () => {
  let inst1UserId: number;
  let inst2UserId: number;
  let instInstructorUserId: number;
  let indepInstructorUserId: number;
  let studentUserId: number;
  let adminUserId: number;

  let inst1Course1Id: number;
  let inst1Course2Id: number;
  let indepCourseId: number;
  let inst2CourseId: number;

  let inst1C1Concept1Id: number;
  let inst1C1Concept2Id: number;
  let inst1C2Concept1Id: number;
  let indepConceptId: number;
  let inst2ConceptId: number;

  const createdQuestionIds: number[] = [];

  beforeAll(async () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;

    // 1. Create Users
    const inst1User = await prisma.user.create({
      data: {
        name: `${PREFIX} Institution 1`,
        username: `${PREFIX}inst1_${suffix}`,
        passwordHash: "hash",
        role: "INSTITUTION",
        institution: {
          create: {
            contactPersonName: `${PREFIX} Contact 1`,
          },
        },
      },
    });
    inst1UserId = inst1User.id;

    const inst2User = await prisma.user.create({
      data: {
        name: `${PREFIX} Institution 2`,
        username: `${PREFIX}inst2_${suffix}`,
        passwordHash: "hash",
        role: "INSTITUTION",
        institution: {
          create: {
            contactPersonName: `${PREFIX} Contact 2`,
          },
        },
      },
    });
    inst2UserId = inst2User.id;

    const instInstructorUser = await prisma.user.create({
      data: {
        name: `${PREFIX} Inst Instructor`,
        username: `${PREFIX}inst_instr_${suffix}`,
        passwordHash: "hash",
        role: "INSTRUCTOR",
        instructor: {
          create: {
            instructorType: "INSTITUTIONAL",
            institutionId: inst1UserId,
          },
        },
      },
    });
    instInstructorUserId = instInstructorUser.id;

    const indepInstructorUser = await prisma.user.create({
      data: {
        name: `${PREFIX} Indep Instructor`,
        username: `${PREFIX}indep_instr_${suffix}`,
        passwordHash: "hash",
        role: "INSTRUCTOR",
        instructor: {
          create: {
            instructorType: "INDEPENDENT",
            institutionId: null,
          },
        },
      },
    });
    indepInstructorUserId = indepInstructorUser.id;

    const studentUser = await prisma.user.create({
      data: {
        name: `${PREFIX} Student`,
        username: `${PREFIX}student_${suffix}`,
        passwordHash: "hash",
        role: "STUDENT",
        student: {
          create: {},
        },
      },
    });
    studentUserId = studentUser.id;

    const adminUser = await prisma.user.create({
      data: {
        name: `${PREFIX} Admin`,
        username: `${PREFIX}admin_${suffix}`,
        passwordHash: "hash",
        role: "ADMIN",
        admin: {
          create: {},
        },
      },
    });
    adminUserId = adminUser.id;

    // 2. Create Courses & Concepts
    const c1 = await prisma.course.create({
      data: {
        institution_id: inst1UserId,
        instructor_id: instInstructorUserId,
        title: `${PREFIX} Course 1`,
      },
    });
    inst1Course1Id = c1.id;

    const c2 = await prisma.course.create({
      data: {
        institution_id: inst1UserId,
        title: `${PREFIX} Course 2`,
      },
    });
    inst1Course2Id = c2.id;

    const cIndep = await prisma.course.create({
      data: {
        instructor_id: indepInstructorUserId,
        title: `${PREFIX} Indep Course`,
      },
    });
    indepCourseId = cIndep.id;

    const cInst2 = await prisma.course.create({
      data: {
        institution_id: inst2UserId,
        title: `${PREFIX} Inst2 Course`,
      },
    });
    inst2CourseId = cInst2.id;

    const c1Concept1 = await prisma.concept.create({
      data: {
        course_id: inst1Course1Id,
        name: `${PREFIX} C1 Concept 1`,
        code: `C1_1_${suffix}`,
      },
    });
    inst1C1Concept1Id = c1Concept1.id;

    const c1Concept2 = await prisma.concept.create({
      data: {
        course_id: inst1Course1Id,
        name: `${PREFIX} C1 Concept 2`,
        code: `C1_2_${suffix}`,
      },
    });
    inst1C1Concept2Id = c1Concept2.id;

    const c2Concept1 = await prisma.concept.create({
      data: {
        course_id: inst1Course2Id,
        name: `${PREFIX} C2 Concept 1`,
        code: `C2_1_${suffix}`,
      },
    });
    inst1C2Concept1Id = c2Concept1.id;

    const indepConcept = await prisma.concept.create({
      data: {
        course_id: indepCourseId,
        name: `${PREFIX} Indep Concept`,
        code: `IND_1_${suffix}`,
      },
    });
    indepConceptId = indepConcept.id;

    const inst2Concept = await prisma.concept.create({
      data: {
        course_id: inst2CourseId,
        name: `${PREFIX} Inst2 Concept`,
        code: `I2_1_${suffix}`,
      },
    });
    inst2ConceptId = inst2Concept.id;
  });

  afterAll(async () => {
    try {
      if (createdQuestionIds.length > 0) {
        // Clear circular FK before deleting questions/versions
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
        inst1C1Concept1Id,
        inst1C1Concept2Id,
        inst1C2Concept1Id,
        indepConceptId,
        inst2ConceptId,
      ].filter(Boolean);
      if (conceptIds.length > 0) {
        await prisma.concept.deleteMany({ where: { id: { in: conceptIds } } });
      }

      const courseIds = [
        inst1Course1Id,
        inst1Course2Id,
        indepCourseId,
        inst2CourseId,
      ].filter(Boolean);
      if (courseIds.length > 0) {
        await prisma.course.deleteMany({ where: { id: { in: courseIds } } });
      }

      const userIds = [
        instInstructorUserId,
        indepInstructorUserId,
        studentUserId,
        adminUserId,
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

  describe("resolveEffectiveOwnerId & role authorization", () => {
    it("resolves institution to itself, institutional instructor to institutionId, independent instructor to itself", async () => {
      await expect(
        resolveEffectiveOwnerId({ userId: inst1UserId, role: "INSTITUTION" }),
      ).resolves.toBe(inst1UserId);

      await expect(
        resolveEffectiveOwnerId({
          userId: instInstructorUserId,
          role: "INSTRUCTOR",
        }),
      ).resolves.toBe(inst1UserId);

      await expect(
        resolveEffectiveOwnerId({
          userId: indepInstructorUserId,
          role: "INSTRUCTOR",
        }),
      ).resolves.toBe(indepInstructorUserId);
    });

    it("rejects STUDENT and ADMIN with FORBIDDEN", async () => {
      await expect(
        resolveEffectiveOwnerId({ userId: studentUserId, role: "STUDENT" }),
      ).rejects.toThrow(ForbiddenError);

      await expect(
        resolveEffectiveOwnerId({ userId: adminUserId, role: "ADMIN" }),
      ).rejects.toThrow(ForbiddenError);
    });

    it("rejects spoofed role when DB row does not exist", async () => {
      await expect(
        resolveEffectiveOwnerId({ userId: studentUserId, role: "INSTRUCTOR" }),
      ).rejects.toThrow(ForbiddenError);
    });
  });

  describe("createQuestion for all 6 types", () => {
    it("creates multiple_choice, true_false, fill_blank, matching, ordering, and essay questions", async () => {
      const actor = { userId: inst1UserId, role: "INSTITUTION" as const };
      const concepts = [{ conceptId: inst1C1Concept1Id, isPrimary: true }];

      const mc = await createQuestion(actor, {
        type: "multiple_choice",
        difficulty: "easy",
        bloomLevel: "remember",
        prompt: `${PREFIX} MC`,
        displayData: {
          options: [
            { id: "a", label: "خيار أ" },
            { id: "b", label: "خيار ب" },
          ],
          shuffleable: true,
        },
        answerKey: { correctOptionId: "a" },
        concepts,
      });
      createdQuestionIds.push(mc.id);
      expect(mc.type).toBe("multiple_choice");
      expect(mc.versionNumber).toBe(1);

      const tf = await createQuestion(actor, {
        type: "true_false",
        difficulty: "easy",
        prompt: `${PREFIX} TF`,
        displayData: {},
        answerKey: { correct: true },
        concepts,
      });
      createdQuestionIds.push(tf.id);
      expect(tf.type).toBe("true_false");

      const fb = await createQuestion(actor, {
        type: "fill_blank",
        difficulty: "medium",
        prompt: `${PREFIX} FB`,
        displayData: { template: "عاصمة مصر هي {{blank_1}}.", blanksCount: 1 },
        answerKey: {
          blanks: [{ index: 1, accepted: ["القاهرة"], caseSensitive: false }],
        },
        gradingConfig: { trimWhitespace: true },
        concepts,
      });
      createdQuestionIds.push(fb.id);
      expect(fb.type).toBe("fill_blank");

      const mt = await createQuestion(actor, {
        type: "matching",
        difficulty: "medium",
        prompt: `${PREFIX} Matching`,
        displayData: {
          leftItems: [
            { id: "l1", label: "1" },
            { id: "l2", label: "2" },
          ],
          rightItems: [
            { id: "r1", label: "واحد" },
            { id: "r2", label: "اثنان" },
          ],
        },
        answerKey: { pairs: { l1: "r1", l2: "r2" } },
        concepts,
      });
      createdQuestionIds.push(mt.id);
      expect(mt.type).toBe("matching");

      const ord = await createQuestion(actor, {
        type: "ordering",
        difficulty: "hard",
        prompt: `${PREFIX} Ordering`,
        displayData: {
          items: [
            { id: "1", label: "أولًا" },
            { id: "2", label: "ثانيًا" },
          ],
        },
        answerKey: { correctOrder: ["1", "2"] },
        concepts,
      });
      createdQuestionIds.push(ord.id);
      expect(ord.type).toBe("ordering");

      const essay = await createQuestion(actor, {
        type: "essay",
        difficulty: "hard",
        prompt: `${PREFIX} Essay`,
        displayData: { maxLength: 1000, guidelines: "اشرح بالتفصيل" },
        answerKey: { sampleAnswer: "نموذج إجابة متكامل" },
        gradingConfig: {
          rubricVersion: 1,
          criteria: [{ name: "الدقة", maxPoints: 10, description: "دقة علمية" }],
        },
        concepts,
      });
      createdQuestionIds.push(essay.id);
      expect(essay.type).toBe("essay");

      // Verify current_version_id and separate question_answer_keys table in DB
      const dbQuestion = await prisma.question.findUnique({
        where: { id: essay.id },
        include: {
          currentVersion: { include: { answerKey: true } },
        },
      });
      expect(dbQuestion?.current_version_id).toBe(essay.versionId);
      expect(dbQuestion?.currentVersion?.version_number).toBe(1);
      expect(dbQuestion?.currentVersion?.answerKey?.question_version_id).toBe(
        essay.versionId,
      );

      // Verify author view vs student-safe view
      const authorView = await getQuestionForAuthor(actor, essay.id);
      expect(authorView.answerKey).toEqual({
        sampleAnswer: "نموذج إجابة متكامل",
      });
      const studentSafe = toStudentSafeQuestion(authorView);
      expect(Object.keys(studentSafe).sort()).toEqual([
        "displayData",
        "prompt",
        "type",
      ]);
      expect("answerKey" in studentSafe).toBe(false);
      expect("gradingConfig" in studentSafe).toBe(false);
    });
  });

  describe("ownership, isolation & concept rules", () => {
    it("sets ownerUserId and createdByUserId correctly for institution, institutional instructor, and independent instructor", async () => {
      const qInst = await createQuestion(
        { userId: inst1UserId, role: "INSTITUTION" },
        {
          type: "true_false",
          difficulty: "easy",
          prompt: `${PREFIX} Owned by inst`,
          displayData: {},
          answerKey: { correct: true },
          concepts: [{ conceptId: inst1C1Concept1Id, isPrimary: true }],
        },
      );
      createdQuestionIds.push(qInst.id);
      expect(qInst.ownerUserId).toBe(inst1UserId);
      expect(qInst.createdByUserId).toBe(inst1UserId);

      const qInstInstr = await createQuestion(
        { userId: instInstructorUserId, role: "INSTRUCTOR" },
        {
          type: "true_false",
          difficulty: "easy",
          prompt: `${PREFIX} Created by inst instructor`,
          displayData: {},
          answerKey: { correct: false },
          concepts: [{ conceptId: inst1C1Concept1Id, isPrimary: true }],
        },
      );
      createdQuestionIds.push(qInstInstr.id);
      expect(qInstInstr.ownerUserId).toBe(inst1UserId);
      expect(qInstInstr.createdByUserId).toBe(instInstructorUserId);

      const qIndep = await createQuestion(
        { userId: indepInstructorUserId, role: "INSTRUCTOR" },
        {
          type: "true_false",
          difficulty: "easy",
          prompt: `${PREFIX} Owned by indep`,
          displayData: {},
          answerKey: { correct: true },
          concepts: [{ conceptId: indepConceptId, isPrimary: true }],
        },
      );
      createdQuestionIds.push(qIndep.id);
      expect(qIndep.ownerUserId).toBe(indepInstructorUserId);
      expect(qIndep.createdByUserId).toBe(indepInstructorUserId);

      // Isolation checks
      await expect(
        getQuestionForAuthor(
          { userId: indepInstructorUserId, role: "INSTRUCTOR" },
          qInst.id,
        ),
      ).rejects.toThrow(NotFoundError);

      await expect(
        getQuestionForAuthor(
          { userId: inst2UserId, role: "INSTITUTION" },
          qInst.id,
        ),
      ).rejects.toThrow(NotFoundError);
    });

    it("rejects concepts from another owner with the exact same NOT_FOUND message as missing concepts", async () => {
      let otherOwnerError: unknown;
      let missingConceptError: unknown;

      try {
        await createQuestion(
          { userId: inst1UserId, role: "INSTITUTION" },
          {
            type: "true_false",
            difficulty: "easy",
            prompt: `${PREFIX} Cross-tenant concept`,
            displayData: {},
            answerKey: { correct: true },
            concepts: [{ conceptId: inst2ConceptId, isPrimary: true }],
          },
        );
      } catch (err) {
        otherOwnerError = err;
      }

      try {
        await createQuestion(
          { userId: inst1UserId, role: "INSTITUTION" },
          {
            type: "true_false",
            difficulty: "easy",
            prompt: `${PREFIX} Non-existent concept`,
            displayData: {},
            answerKey: { correct: true },
            concepts: [{ conceptId: 999999999, isPrimary: true }],
          },
        );
      } catch (err) {
        missingConceptError = err;
      }

      expect(otherOwnerError).toBeInstanceOf(NotFoundError);
      expect(missingConceptError).toBeInstanceOf(NotFoundError);
      expect((otherOwnerError as Error).message).toBe(
        (missingConceptError as Error).message,
      );
    });

    it("enforces primary concept rule per course and requires at least 1 concept", async () => {
      const actor = { userId: inst1UserId, role: "INSTITUTION" as const };

      // 0 concepts -> ValidationError
      await expect(
        createQuestion(actor, {
          type: "true_false",
          difficulty: "easy",
          prompt: `${PREFIX} No concepts`,
          displayData: {},
          answerKey: { correct: true },
          concepts: [],
        }),
      ).rejects.toThrow(ValidationError);

      // 2 primaries in same course -> ValidationError
      await expect(
        createQuestion(actor, {
          type: "true_false",
          difficulty: "easy",
          prompt: `${PREFIX} Two primaries same course`,
          displayData: {},
          answerKey: { correct: true },
          concepts: [
            { conceptId: inst1C1Concept1Id, isPrimary: true },
            { conceptId: inst1C1Concept2Id, isPrimary: true },
          ],
        }),
      ).rejects.toThrow(ValidationError);

      // 0 primaries in a course -> ValidationError
      await expect(
        createQuestion(actor, {
          type: "true_false",
          difficulty: "easy",
          prompt: `${PREFIX} Zero primaries`,
          displayData: {},
          answerKey: { correct: true },
          concepts: [{ conceptId: inst1C1Concept1Id, isPrimary: false }],
        }),
      ).rejects.toThrow(ValidationError);

      // 1 primary per course across 2 courses -> accepted
      const multiCourse = await createQuestion(actor, {
        type: "true_false",
        difficulty: "easy",
        prompt: `${PREFIX} Multi-course primary`,
        displayData: {},
        answerKey: { correct: true },
        concepts: [
          { conceptId: inst1C1Concept1Id, isPrimary: true },
          { conceptId: inst1C1Concept2Id, isPrimary: false },
          { conceptId: inst1C2Concept1Id, isPrimary: true },
        ],
      });
      createdQuestionIds.push(multiCourse.id);
      expect(multiCourse.concepts).toHaveLength(3);
    });
  });

  describe("soft delete & transaction atomicity", () => {
    it("hides soft-deleted questions unless includeDeleted is true", async () => {
      const actor = { userId: inst1UserId, role: "INSTITUTION" as const };
      const q = await createQuestion(actor, {
        type: "true_false",
        difficulty: "easy",
        prompt: `${PREFIX} Soft delete test`,
        displayData: {},
        answerKey: { correct: true },
        concepts: [{ conceptId: inst1C1Concept1Id, isPrimary: true }],
      });
      createdQuestionIds.push(q.id);

      await prisma.question.update({
        where: { id: q.id },
        data: { deleted_at: new Date() },
      });

      await expect(getQuestionForAuthor(actor, q.id)).rejects.toThrow(
        NotFoundError,
      );

      const withDeleted = await getQuestionForAuthor(actor, q.id, {
        includeDeleted: true,
      });
      expect(withDeleted.id).toBe(q.id);
    });

    it("rolls back question, question_version, and question_answer_key if QuestionConcept fails inside $transaction", async () => {
      const actor = { userId: inst1UserId, role: "INSTITUTION" as const };
      const [beforeQuestions, beforeVersions, beforeKeys] = await Promise.all([
        prisma.question.count(),
        prisma.questionVersion.count(),
        prisma.questionAnswerKey.count(),
      ]);

      const origTx = prisma.$transaction.bind(prisma);
      const spy = jest
        .spyOn(prisma, "$transaction")
        .mockImplementationOnce(async (fn: any, opts?: any) => {
          return origTx(async (tx: any) => {
            tx.questionConcept.createMany = async () => {
              throw new Error("Simulated failure at QuestionConcept step");
            };
            return fn(tx);
          }, opts);
        });

      await expect(
        createQuestion(actor, {
          type: "true_false",
          difficulty: "easy",
          prompt: `${PREFIX} Atomicity rollback`,
          displayData: {},
          answerKey: { correct: true },
          concepts: [{ conceptId: inst1C1Concept1Id, isPrimary: true }],
        }),
      ).rejects.toThrow("Simulated failure at QuestionConcept step");

      spy.mockRestore();

      const [afterQuestions, afterVersions, afterKeys] = await Promise.all([
        prisma.question.count(),
        prisma.questionVersion.count(),
        prisma.questionAnswerKey.count(),
      ]);

      expect(afterQuestions).toBe(beforeQuestions);
      expect(afterVersions).toBe(beforeVersions);
      expect(afterKeys).toBe(beforeKeys);
    });

    it("enforces read isolation: independent instructor and another institution get NOT_FOUND for institution question", async () => {
      const q = await createQuestion(
        { userId: inst1UserId, role: "INSTITUTION" },
        {
          type: "true_false",
          difficulty: "easy",
          prompt: `${PREFIX} Read isolation check`,
          displayData: {},
          answerKey: { correct: true },
          concepts: [{ conceptId: inst1C1Concept1Id, isPrimary: true }],
        },
      );
      createdQuestionIds.push(q.id);

      await expect(
        getQuestionForAuthor(
          { userId: indepInstructorUserId, role: "INSTRUCTOR" },
          q.id,
        ),
      ).rejects.toThrow(NotFoundError);

      await expect(
        getQuestionForAuthor(
          { userId: inst2UserId, role: "INSTITUTION" },
          q.id,
        ),
      ).rejects.toThrow(NotFoundError);
    });

    it("points currentVersionId to version 1 immediately after creation", async () => {
      const q = await createQuestion(
        { userId: inst1UserId, role: "INSTITUTION" },
        {
          type: "true_false",
          difficulty: "easy",
          prompt: `${PREFIX} Version 1 pointer check`,
          displayData: {},
          answerKey: { correct: true },
          concepts: [{ conceptId: inst1C1Concept1Id, isPrimary: true }],
        },
      );
      createdQuestionIds.push(q.id);

      const dbRow = await prisma.question.findUnique({
        where: { id: q.id },
        include: { currentVersion: true },
      });

      expect(dbRow?.current_version_id).toBe(q.versionId);
      expect(dbRow?.currentVersion?.version_number).toBe(1);
    });
  });
});

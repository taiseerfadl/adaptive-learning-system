import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma/client";
import { hashPassword } from "@/lib/auth/bcrypt";
import {
  InstructorType,
  PermissionLevel,
  Role,
  UserStatus,
} from "@/generated/prisma/client";

const adapter = new PrismaMariaDb({
  host: process.env.DATABASE_HOST!,
  port: Number(process.env.DATABASE_PORT ?? 3306),
  user: process.env.DATABASE_USER!,
  password: process.env.DATABASE_PASSWORD ?? "",
  database: process.env.DATABASE_NAME!,
  connectionLimit: 5,
});

const prisma = new PrismaClient({ adapter });

const PASSWORDS = {
  admin: "T@iseer#2026_Admin!",
  institution: "Inst@2026#Demo!",
  instructor: "Instr@2026#Demo!",
  student: "Stud@2026#Demo!",
} as const;

async function main() {
  const adminPassword = await hashPassword(PASSWORDS.admin);
  const institutionPassword = await hashPassword(PASSWORDS.institution);
  const instructorPassword = await hashPassword(PASSWORDS.instructor);
  const studentPassword = await hashPassword(PASSWORDS.student);

  const admin = await prisma.user.upsert({
    where: { username: "TAISEER" },
    update: {
      name: "Taiseer Admin",
      email: "taiseer.admin@yut-ahp.local",
      phoneNumber: "+967700000001",
      passwordHash: adminPassword,
      profileImageUrl: null,
      role: Role.ADMIN,
      status: UserStatus.ACTIVE,
      emailVerified: true,
      phoneVerified: true,
    },
    create: {
      name: "Taiseer Admin",
      username: "taiseer",
      email: "taiseer.admin@yut-ahp.local",
      phoneNumber: "+967700000001",
      passwordHash: adminPassword,
      profileImageUrl: null,
      role: Role.ADMIN,
      status: UserStatus.ACTIVE,
      emailVerified: true,
      phoneVerified: true,
    },
  });

  await prisma.admin.upsert({
    where: { userId: admin.id },
    update: { permissionLevel: PermissionLevel.SUPER_ADMIN },
    create: {
      userId: admin.id,
      permissionLevel: PermissionLevel.SUPER_ADMIN,
    },
  });

  const institution = await prisma.user.upsert({
    where: { username: "institution.demo" },
    update: {
      name: "Demo Institution",
      email: "institution@yut-ahp.local",
      phoneNumber: "+967700000002",
      passwordHash: institutionPassword,
      profileImageUrl: null,
      role: Role.INSTITUTION,
      status: UserStatus.ACTIVE,
      emailVerified: true,
      phoneVerified: true,
    },
    create: {
      name: "Demo Institution",
      username: "institution.demo",
      email: "institution@yut-ahp.local",
      phoneNumber: "+967700000002",
      passwordHash: institutionPassword,
      profileImageUrl: null,
      role: Role.INSTITUTION,
      status: UserStatus.ACTIVE,
      emailVerified: true,
      phoneVerified: true,
    },
  });

  await prisma.institution.upsert({
    where: { userId: institution.id },
    update: {
      commercialRegistryNo: "YUT-DEMO-001",
      contactPersonName: "Institution Demo Manager",
    },
    create: {
      userId: institution.id,
      commercialRegistryNo: "YUT-DEMO-001",
      contactPersonName: "Institution Demo Manager",
    },
  });

  const instructor = await prisma.user.upsert({
    where: { username: "instructor.demo" },
    update: {
      name: "Demo Instructor",
      email: "instructor@yut-ahp.local",
      phoneNumber: "+967700000003",
      passwordHash: instructorPassword,
      profileImageUrl: null,
      role: Role.INSTRUCTOR,
      status: UserStatus.ACTIVE,
      emailVerified: true,
      phoneVerified: true,
    },
    create: {
      name: "Demo Instructor",
      username: "instructor.demo",
      email: "instructor@yut-ahp.local",
      phoneNumber: "+967700000003",
      passwordHash: instructorPassword,
      profileImageUrl: null,
      role: Role.INSTRUCTOR,
      status: UserStatus.ACTIVE,
      emailVerified: true,
      phoneVerified: true,
    },
  });

  await prisma.instructor.upsert({
    where: { userId: instructor.id },
    update: {
      cvUrl: null,
      instructorType: InstructorType.INSTITUTIONAL,
      academicId: "INS-DEMO-001",
      institutionId: institution.id,
    },
    create: {
      userId: instructor.id,
      cvUrl: null,
      instructorType: InstructorType.INSTITUTIONAL,
      academicId: "INS-DEMO-001",
      institutionId: institution.id,
    },
  });

  const student = await prisma.user.upsert({
    where: { username: "student.demo" },
    update: {
      name: "Demo Student",
      email: "student@yut-ahp.local",
      phoneNumber: "+967700000004",
      passwordHash: studentPassword,
      profileImageUrl: null,
      role: Role.STUDENT,
      status: UserStatus.ACTIVE,
      emailVerified: true,
      phoneVerified: true,
    },
    create: {
      name: "Demo Student",
      username: "student.demo",
      email: "student@yut-ahp.local",
      phoneNumber: "+967700000004",
      passwordHash: studentPassword,
      profileImageUrl: null,
      role: Role.STUDENT,
      status: UserStatus.ACTIVE,
      emailVerified: true,
      phoneVerified: true,
    },
  });

  await prisma.student.upsert({
    where: { userId: student.id },
    update: {
      major: "Information Technology",
      academicLevel: "Level 4",
      progressPoints: 0,
      academicId: "STD-DEMO-001",
      institutionId: institution.id,
    },
    create: {
      userId: student.id,
      major: "Information Technology",
      academicLevel: "Level 4",
      progressPoints: 0,
      academicId: "STD-DEMO-001",
      institutionId: institution.id,
    },
  });

  // Seed Adaptive Course, Levels, Lessons, Materials, Concepts & Assessments (idempotent)
  let demoCourse = await prisma.course.findFirst({
    where: { code: "PY-ADAPT-101" },
  });

  if (!demoCourse) {
    demoCourse = await prisma.course.create({
      data: {
        institutionId: institution.id,
        instructorId: instructor.id,
        title: "أساسيات البرمجة بلغة بايثون والتفكير المنطقي",
        code: "PY-ADAPT-101",
        description:
          "دورة تكيفية متكاملة لبناء أساس قوي في المتغيرات، الجمل الشرطية، والحلقات التكرارية.",
        category: "البرمجة وعلوم الحاسب",
        level: "beginner",
        priceType: "free",
        price: 0,
        durationHours: 12,
        durationWeeks: 4,
        status: "published",
        completionRequirement: "all_lessons_and_assessments",
        passingPercentage: 70,
      },
    });

    const lvl1 = await prisma.courseLevel.create({
      data: {
        courseId: demoCourse.id,
        levelNumber: 1,
        title: "أساسيات بايثون والمتغيرات",
        description: "التعرف على المتغيرات وأنواع البيانات والعمليات الحسابية.",
        orderIndex: 1,
      },
    });

    const lvl2 = await prisma.courseLevel.create({
      data: {
        courseId: demoCourse.id,
        levelNumber: 2,
        title: "التحكم في التدفق والحلقات",
        description: "الجمل الشرطية if/else وحلقات التكرار for و while.",
        orderIndex: 2,
      },
    });

    const lesson1 = await prisma.lesson.create({
      data: {
        levelId: lvl1.id,
        title: "المتغيرات وأنواع البيانات",
        objectives: "فهم تعريف المتغيرات والتمييز بين النصوص والأعداد الصحيحة والعشرية.",
        content:
          "المتغير هو اسم رمزي يُخزن فيه قيمة داخل الذاكرة. في بايثون لا نحتاج لتحديد النوع مسبقاً، مثل: x = 10 أو name = 'أحمد'.",
        durationMinutes: 15,
        orderIndex: 1,
      },
    });

    const lesson2 = await prisma.lesson.create({
      data: {
        levelId: lvl2.id,
        title: "الجمل الشرطية (if / else)",
        objectives: "كتابة شروط منطقية لاتخاذ القرارات داخل البرنامج.",
        content:
          "تُستخدم الجمل الشرطية لتنفيذ كود معين بناءً على تحقق شرط منطقي، مثل: if score >= 50: print('ناجح').",
        durationMinutes: 20,
        orderIndex: 1,
      },
    });

    await prisma.learningMaterial.create({
      data: {
        lessonId: lesson1.id,
        title: "ملخص أنواع البيانات الأساسية",
        type: "TEXT",
        content: "int للأعداد الصحيحة، float للأعداد العشرية، str للنصوص، bool للقيم المنطقية.",
        orderIndex: 1,
      },
    });

    const concept1 = await prisma.concept.create({
      data: {
        courseId: demoCourse.id,
        levelId: lvl1.id,
        lessonId: lesson1.id,
        name: "المتغيرات وأنواع البيانات",
        code: "PY_VARS_TYPES",
      },
    });

    const concept2 = await prisma.concept.create({
      data: {
        courseId: demoCourse.id,
        levelId: lvl2.id,
        lessonId: lesson2.id,
        name: "الجمل الشرطية",
        code: "PY_CONDITIONALS",
      },
    });

    const quiz1 = await prisma.assessment.create({
      data: {
        courseId: demoCourse.id,
        levelId: lvl1.id,
        lessonId: lesson1.id,
        type: "LESSON_QUIZ",
        title: "اختبار درس المتغيرات وأنواع البيانات",
        passingScore: 0.7,
        timeLimitMinutes: 10,
        maxAttempts: 3,
      },
    });

    const q1 = await prisma.question.create({
      data: {
        assessmentId: quiz1.id,
        conceptId: concept1.id,
        questionType: "MCQ",
        questionText: "أي من القيم التالية تمثل نوع بيانات نصي (str) في بايثون؟",
        points: 1,
        orderIndex: 1,
      },
    });

    await prisma.questionOption.createMany({
      data: [
        { questionId: q1.id, optionText: "'مرحباً'", isCorrect: true, orderIndex: 1 },
        { questionId: q1.id, optionText: "42", isCorrect: false, orderIndex: 2 },
        { questionId: q1.id, optionText: "3.14", isCorrect: false, orderIndex: 3 },
      ],
    });

    const q2 = await prisma.question.create({
      data: {
        assessmentId: quiz1.id,
        conceptId: concept2.id,
        questionType: "TRUE_FALSE",
        questionText: "تُستخدم الكلمة المفتاحية if لاختبار شرط منطقي في بايثون.",
        points: 1,
        orderIndex: 2,
      },
    });

    await prisma.questionOption.createMany({
      data: [
        { questionId: q2.id, optionText: "صح", isCorrect: true, orderIndex: 1 },
        { questionId: q2.id, optionText: "خطأ", isCorrect: false, orderIndex: 2 },
      ],
    });

    await prisma.courseEnrollment.create({
      data: {
        institutionId: institution.id,
        courseId: demoCourse.id,
        studentId: student.id,
        status: "active",
        paymentStatus: "paid",
      },
    });

    await prisma.studentCourseProgress.create({
      data: {
        studentId: student.id,
        courseId: demoCourse.id,
        currentLevelNumber: 1,
        lastLessonId: lesson1.id,
        unlockedLevelsJson: "[1]",
      },
    });
  }

  console.log("\nYUT-AHP authentication seed completed.\n");
  console.table([
    {
      role: "ADMIN",
      username: "taiseer",
      password: PASSWORDS.admin,
    },
    {
      role: "INSTITUTION",
      username: "institution.demo",
      password: PASSWORDS.institution,
    },
    {
      role: "INSTRUCTOR",
      username: "instructor.demo",
      password: PASSWORDS.instructor,
    },
    {
      role: "STUDENT",
      username: "student.demo",
      password: PASSWORDS.student,
    },
  ]);
}

main()
  .catch((error) => {
    console.error("SEED_ERROR:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

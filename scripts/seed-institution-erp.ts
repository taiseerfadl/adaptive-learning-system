import "dotenv/config";
import { prisma } from "../lib/db/prisma";

async function seedInstitutionErp() {
  console.log("Starting Institution ERP foundational seed...");

  // 1. Locate or create institution
  let institution = await prisma.institution.findFirst({
    include: { user: true },
  });

  if (!institution) {
    throw new Error("No institution found in the database. Please register an institution first.");
  }

  const institutionId = institution.userId;
  console.log(`Using Institution: ${institution.user.name || institution.user.username} (ID: ${institutionId})`);

  // Update institution profile
  await prisma.institution.update({
    where: { userId: institutionId },
    data: {
      commercialRegistryNo: institution.commercialRegistryNo || "CR-JAWAHER-2026",
      contactPersonName: institution.contactPersonName || "أ. جواهر العباسي",
      phone: institution.phone || "+967 1 456789",
      address: institution.address || "صنعاء - شارع حدة - برج الأكاديمية",
      website: institution.website || "https://jawaher-academy.edu",
      description: institution.description || "أكاديمية تعليمية وتدريبية متخصصة في تأهيل الكوادر التقنية والإدارية بأحدث المناهج التفاعلية والشهادات المعتمدة.",
    },
  });

  // 2. Instructors
  const instructors = await prisma.instructor.findMany({
    include: { user: true },
  });

  if (instructors.length > 0) {
    // Link instructors to this institution
    for (const inst of instructors) {
      await prisma.instructor.update({
        where: { userId: inst.userId },
        data: {
          institutionId: institutionId,
          instructorType: "INSTITUTIONAL",
          academicId: inst.academicId || `INS-${inst.userId}`,
        },
      });
    }
  }

  const primaryInstructorId = instructors[0]?.userId;
  const secondaryInstructorId = instructors[1]?.userId || primaryInstructorId;

  // 3. Students
  const students = await prisma.student.findMany({
    include: { user: true },
  });

  for (let i = 0; i < students.length; i++) {
    const std = students[i];
    await prisma.student.update({
      where: { userId: std.userId },
      data: {
        institutionId: institutionId,
        academicId: std.academicId || `STD-2026-${(i + 1).toString().padStart(3, "0")}`,
        major: std.major || (i % 2 === 0 ? "هندسة البرمجيات" : "نظم المعلومات"),
        academicLevel: std.academicLevel || "المستوى الثالث",
      },
    });
  }

  // 4. Courses
  const course1 = await prisma.course.upsert({
    where: { id: 1 },
    update: {
      title: "دبلوم تطوير تطبيقات الويب الشامل (Full Stack)",
      code: "CS-101",
      description: "برنامج تدريبي مكثف يغطي أحدث تقنيات تطوير الويب: React, Next.js, Node.js, قواعد البيانات، وبناء واجهات احترافية.",
      durationHours: 120,
      durationWeeks: 12,
      price: 350.0,
      priceType: "paid",
      status: "published",
      level: "متوسط إلى متقدم",
      institutionId: institutionId,
      instructorId: primaryInstructorId,
    },
    create: {
      id: 1,
      title: "دبلوم تطوير تطبيقات الويب الشامل (Full Stack)",
      code: "CS-101",
      description: "برنامج تدريبي مكثف يغطي أحدث تقنيات تطوير الويب: React, Next.js, Node.js, قواعد البيانات، وبناء واجهات احترافية.",
      durationHours: 120,
      durationWeeks: 12,
      price: 350.0,
      priceType: "paid",
      status: "published",
      level: "متوسط إلى متقدم",
      institutionId: institutionId,
      instructorId: primaryInstructorId,
    },
  });

  const course2 = await prisma.course.upsert({
    where: { id: 2 },
    update: {
      title: "أساسيات علم البيانات والذكاء الاصطناعي",
      code: "AI-201",
      description: "مقدمة شاملة في معالجة البيانات، خوارزميات تعلم الآلة، واستخدام نماذج الذكاء الاصطناعي في حل المشكلات الحقيقية.",
      durationHours: 80,
      durationWeeks: 8,
      price: 400.0,
      priceType: "paid",
      status: "published",
      level: "متوسط",
      institutionId: institutionId,
      instructorId: secondaryInstructorId,
    },
    create: {
      id: 2,
      title: "أساسيات علم البيانات والذكاء الاصطناعي",
      code: "AI-201",
      description: "مقدمة شاملة في معالجة البيانات، خوارزميات تعلم الآلة، واستخدام نماذج الذكاء الاصطناعي في حل المشكلات الحقيقية.",
      durationHours: 80,
      durationWeeks: 8,
      price: 400.0,
      priceType: "paid",
      status: "published",
      level: "متوسط",
      institutionId: institutionId,
      instructorId: secondaryInstructorId,
    },
  });

  const course3 = await prisma.course.upsert({
    where: { id: 3 },
    update: {
      title: "إدارة الأعمال والتحول الرقمي للمؤسسات",
      code: "MGT-301",
      description: "دورة تخصصية في استراتيجيات القيادة الحديثة والتحول الرقمي وإدارة المشاريع الرشيقة.",
      durationHours: 60,
      durationWeeks: 6,
      price: 250.0,
      priceType: "paid",
      status: "published",
      level: "جميع المستويات",
      institutionId: institutionId,
      instructorId: primaryInstructorId,
    },
    create: {
      id: 3,
      title: "إدارة الأعمال والتحول الرقمي للمؤسسات",
      code: "MGT-301",
      description: "دورة تخصصية في استراتيجيات القيادة الحديثة والتحول الرقمي وإدارة المشاريع الرشيقة.",
      durationHours: 60,
      durationWeeks: 6,
      price: 250.0,
      priceType: "paid",
      status: "published",
      level: "جميع المستويات",
      institutionId: institutionId,
      instructorId: primaryInstructorId,
    },
  });

  // 5. Batches
  const batch1 = await prisma.courseBatch.upsert({
    where: { id: 1 },
    update: {
      courseId: course1.id,
      name: "المجموعة الأولى - صباحي",
      code: "FS-01-M",
      capacity: 25,
      instructorId: primaryInstructorId,
      scheduleDays: "الأحد، الثلاثاء، الخميس",
      scheduleTime: "09:00 ص - 11:30 ص",
      room: "معمل الخوارزمي (1)",
      status: "active",
      startDate: new Date("2026-11-01"),
      endDate: new Date("2027-01-25"),
    },
    create: {
      id: 1,
      courseId: course1.id,
      name: "المجموعة الأولى - صباحي",
      code: "FS-01-M",
      capacity: 25,
      instructorId: primaryInstructorId,
      scheduleDays: "الأحد، الثلاثاء، الخميس",
      scheduleTime: "09:00 ص - 11:30 ص",
      room: "معمل الخوارزمي (1)",
      status: "active",
      startDate: new Date("2026-11-01"),
      endDate: new Date("2027-01-25"),
    },
  });

  const batch2 = await prisma.courseBatch.upsert({
    where: { id: 2 },
    update: {
      courseId: course1.id,
      name: "المجموعة الثانية - مسائي",
      code: "FS-02-E",
      capacity: 20,
      instructorId: secondaryInstructorId,
      scheduleDays: "السبت، الإثنين، الأربعاء",
      scheduleTime: "04:00 م - 06:30 م",
      room: "معمل ابن الهيثم (2)",
      status: "active",
      startDate: new Date("2026-11-10"),
      endDate: new Date("2027-02-05"),
    },
    create: {
      id: 2,
      courseId: course1.id,
      name: "المجموعة الثانية - مسائي",
      code: "FS-02-E",
      capacity: 20,
      instructorId: secondaryInstructorId,
      scheduleDays: "السبت، الإثنين، الأربعاء",
      scheduleTime: "04:00 م - 06:30 م",
      room: "معمل ابن الهيثم (2)",
      status: "active",
      startDate: new Date("2026-11-10"),
      endDate: new Date("2027-02-05"),
    },
  });

  const batch3 = await prisma.courseBatch.upsert({
    where: { id: 3 },
    update: {
      courseId: course2.id,
      name: "شعبة الذكاء الاصطناعي العامة",
      code: "AI-01",
      capacity: 30,
      instructorId: secondaryInstructorId,
      scheduleDays: "الأحد، الثلاثاء",
      scheduleTime: "05:00 م - 07:30 م",
      room: "قاعة تورنغ التفاعلية",
      status: "active",
      startDate: new Date("2026-11-15"),
      endDate: new Date("2027-01-15"),
    },
    create: {
      id: 3,
      courseId: course2.id,
      name: "شعبة الذكاء الاصطناعي العامة",
      code: "AI-01",
      capacity: 30,
      instructorId: secondaryInstructorId,
      scheduleDays: "الأحد، الثلاثاء",
      scheduleTime: "05:00 م - 07:30 م",
      room: "قاعة تورنغ التفاعلية",
      status: "active",
      startDate: new Date("2026-11-15"),
      endDate: new Date("2027-01-15"),
    },
  });

  // 6. Enrollments
  if (students.length > 0) {
    const student1 = students[0];
    await prisma.courseEnrollment.upsert({
      where: {
        courseId_studentId_batchId: {
          courseId: course1.id,
          studentId: student1.userId,
          batchId: batch1.id,
        },
      },
      update: {
        institutionId: institutionId,
        status: "active",
        completionRate: 68.5,
        finalGrade: 88,
        paymentStatus: "paid",
      },
      create: {
        institutionId: institutionId,
        courseId: course1.id,
        batchId: batch1.id,
        studentId: student1.userId,
        status: "active",
        completionRate: 68.5,
        finalGrade: 88,
        paymentStatus: "paid",
      },
    });

    if (students.length > 1) {
      const student2 = students[1];
      await prisma.courseEnrollment.upsert({
        where: {
          courseId_studentId_batchId: {
            courseId: course1.id,
            studentId: student2.userId,
            batchId: batch1.id,
          },
        },
        update: {
          institutionId: institutionId,
          status: "active",
          completionRate: 42.0,
          finalGrade: 76,
          paymentStatus: "partial",
        },
        create: {
          institutionId: institutionId,
          courseId: course1.id,
          batchId: batch1.id,
          studentId: student2.userId,
          status: "active",
          completionRate: 42.0,
          finalGrade: 76,
          paymentStatus: "partial",
        },
      });
    }
  }

  // 7. Student Attendance records
  if (students.length > 0) {
    const student1 = students[0];
    const dates = [
      new Date("2026-11-01"),
      new Date("2026-11-03"),
      new Date("2026-11-05"),
    ];
    for (const d of dates) {
      const existing = await prisma.studentAttendance.findFirst({
        where: {
          institutionId: institutionId,
          studentId: student1.userId,
          date: d,
        },
      });
      if (!existing) {
        await prisma.studentAttendance.create({
          data: {
            institutionId: institutionId,
            studentId: student1.userId,
            batchId: batch1.id,
            date: d,
            status: "present",
            notes: "حضور في الموعد ومشاركة ممتازة",
          },
        });
      }
    }
  }

  // 8. Trainer Schedules & Evaluations
  if (primaryInstructorId) {
    const existingSchedule = await prisma.trainerSchedule.findFirst({
      where: { institutionId: institutionId, trainerId: primaryInstructorId },
    });
    if (!existingSchedule) {
      await prisma.trainerSchedule.createMany({
        data: [
          {
            institutionId: institutionId,
            trainerId: primaryInstructorId,
            courseId: course1.id,
            batchId: batch1.id,
            dayOfWeek: "الأحد",
            startTime: "09:00",
            endTime: "11:30",
            location: "معمل الخوارزمي (1)",
            notes: "محاضرة نظرية وتطبيق عملي",
          },
          {
            institutionId: institutionId,
            trainerId: primaryInstructorId,
            courseId: course1.id,
            batchId: batch1.id,
            dayOfWeek: "الثلاثاء",
            startTime: "09:00",
            endTime: "11:30",
            location: "معمل الخوارزمي (1)",
            notes: "جلسة مراجعة ومشاريع برمجية",
          },
        ],
      });
    }

    const existingEval = await prisma.trainerEvaluation.findFirst({
      where: { institutionId: institutionId, trainerId: primaryInstructorId },
    });
    if (!existingEval) {
      await prisma.trainerEvaluation.create({
        data: {
          institutionId: institutionId,
          trainerId: primaryInstructorId,
          period: "الفصل الأول 2026",
          rating: 4.85,
          feedback: "أداء متميز وتفاعل استثنائي مع الطلاب وإيصال المعلومة باحترافية عالية.",
          evaluatedBy: "لجنة الجودة الأكاديمية",
        },
      });
    }
  }

  // 9. HR Module (Employees, Leaves, Payroll, Attendance)
  const existingEmployees = await prisma.employee.count({
    where: { institutionId },
  });

  if (existingEmployees === 0) {
    const emp1 = await prisma.employee.create({
      data: {
        institutionId,
        fullName: instructors[0]?.user.name || "م. شمس عبد القادر",
        email: instructors[0]?.user.email || "shams@adaptive.local",
        phoneNumber: instructors[0]?.user.phoneNumber || "+967770000001",
        nationalId: "1012398471",
        jobTitle: "كبير مدربي تقنية المعلومات والبرمجة",
        department: "قسم علوم الحاسوب والبرمجيات",
        employmentType: "full_time",
        hireDate: new Date("2025-09-01"),
        basicSalary: 850.0,
        status: "active",
      },
    });

    const emp2 = await prisma.employee.create({
      data: {
        institutionId,
        fullName: instructors[1]?.user.name || "أ. حنين خالد العريقي",
        email: instructors[1]?.user.email || "haneen@adaptive.local",
        phoneNumber: instructors[1]?.user.phoneNumber || "+967770000002",
        nationalId: "1012398472",
        jobTitle: "مدربة ومطورة مناهج الذكاء الاصطناعي",
        department: "قسم الذكاء الاصطناعي والبيانات",
        employmentType: "full_time",
        hireDate: new Date("2025-10-15"),
        basicSalary: 800.0,
        status: "active",
      },
    });

    const emp3 = await prisma.employee.create({
      data: {
        institutionId,
        fullName: "أحمد منصور الراعي",
        email: "ahmed.raee@jawaher-academy.edu",
        phoneNumber: "+967771239845",
        nationalId: "1012398473",
        jobTitle: "منسق الشؤون الأكاديمية والتدريب",
        department: "الشؤون الأكاديمية",
        employmentType: "full_time",
        hireDate: new Date("2025-06-01"),
        basicSalary: 600.0,
        status: "active",
      },
    });

    const emp4 = await prisma.employee.create({
      data: {
        institutionId,
        fullName: "فاطمة أحمد السقاف",
        email: "fatima.saqqaf@jawaher-academy.edu",
        phoneNumber: "+967772349811",
        nationalId: "1012398474",
        jobTitle: "محاسبة مالية ومسؤولة الخزينة",
        department: "الإدارة المالية",
        employmentType: "full_time",
        hireDate: new Date("2025-08-01"),
        basicSalary: 650.0,
        status: "active",
      },
    });

    // Leaves
    await prisma.employeeLeave.create({
      data: {
        institutionId,
        employeeId: emp3.id,
        leaveType: "annual",
        startDate: new Date("2026-11-20"),
        endDate: new Date("2026-11-24"),
        reason: "إجازة سنوية اعتيادية",
        status: "approved",
      },
    });

    // Payroll Records for Current Month
    const currentMonth = new Date().getMonth() + 1;
    const currentYear = new Date().getFullYear();

    await prisma.payrollRecord.createMany({
      data: [
        {
          institutionId,
          employeeId: emp1.id,
          month: currentMonth,
          year: currentYear,
          basicSalary: 850.0,
          allowances: 100.0,
          deductions: 25.0,
          netSalary: 925.0,
          paymentStatus: "paid",
          paidAt: new Date(),
          notes: "تحويل بنكي - راتب شهر كامل",
        },
        {
          institutionId,
          employeeId: emp2.id,
          month: currentMonth,
          year: currentYear,
          basicSalary: 800.0,
          allowances: 50.0,
          deductions: 0.0,
          netSalary: 850.0,
          paymentStatus: "paid",
          paidAt: new Date(),
          notes: "تحويل بنكي",
        },
        {
          institutionId,
          employeeId: emp3.id,
          month: currentMonth,
          year: currentYear,
          basicSalary: 600.0,
          allowances: 40.0,
          deductions: 10.0,
          netSalary: 630.0,
          paymentStatus: "pending",
          notes: "قيد المراجعة والاعتماد",
        },
        {
          institutionId,
          employeeId: emp4.id,
          month: currentMonth,
          year: currentYear,
          basicSalary: 650.0,
          allowances: 50.0,
          deductions: 0.0,
          netSalary: 700.0,
          paymentStatus: "pending",
          notes: "قيد الصرف",
        },
      ],
    });

    // Employee Attendance for today
    const today = new Date();
    await prisma.employeeAttendance.createMany({
      data: [
        {
          institutionId,
          employeeId: emp1.id,
          date: today,
          checkIn: "08:15",
          checkOut: "15:00",
          status: "present",
          notes: "حضور في الموعد",
        },
        {
          institutionId,
          employeeId: emp2.id,
          date: today,
          checkIn: "08:28",
          checkOut: "15:05",
          status: "present",
          notes: "حضور نظامي",
        },
        {
          institutionId,
          employeeId: emp3.id,
          date: today,
          checkIn: "08:05",
          checkOut: "15:30",
          status: "present",
          notes: "إشراف على المعامل الصباحية",
        },
        {
          institutionId,
          employeeId: emp4.id,
          date: today,
          checkIn: "08:30",
          checkOut: "15:00",
          status: "present",
          notes: "حضور في الموعد",
        },
      ],
    });
  }

  // 10. Finance Module (Transactions, Invoices, Receipts)
  const existingTransactions = await prisma.financialTransaction.count({
    where: { institutionId },
  });

  if (existingTransactions === 0) {
    await prisma.financialTransaction.createMany({
      data: [
        {
          institutionId,
          type: "revenue",
          category: "رسوم دورات تدريبية",
          amount: 350.0,
          paymentMethod: "bank_transfer",
          reference: "TXN-2026-101",
          description: "سداد رسوم دبلوم تطوير الويب كاملاً - الطالبة حنان",
          transactionDate: new Date("2026-11-01"),
        },
        {
          institutionId,
          type: "revenue",
          category: "رسوم دورات تدريبية",
          amount: 175.0,
          paymentMethod: "cash",
          reference: "TXN-2026-102",
          description: "دفعة أولى (50%) رسوم دبلوم الويب - الطالبة زرفة",
          transactionDate: new Date("2026-11-02"),
        },
        {
          institutionId,
          type: "expense",
          category: "رواتب ومكافآت",
          amount: 1775.0,
          paymentMethod: "bank_transfer",
          reference: "SAL-2026-11",
          description: "صرف رواتب الكادر التدريبي لشهر نوفمبر",
          transactionDate: new Date("2026-11-05"),
        },
        {
          institutionId,
          type: "expense",
          category: "تجهيزات ومعامل حاسوب",
          amount: 420.0,
          paymentMethod: "card",
          reference: "EXP-2026-088",
          description: "تجديد تراخيص البرمجيات وشبكة المعمل الرئيسي",
          transactionDate: new Date("2026-11-06"),
        },
      ],
    });

    // Invoices
    const student1 = students[0];
    const student2 = students[1];

    if (student1) {
      const inv1 = await prisma.invoice.create({
        data: {
          institutionId,
          invoiceNumber: "INV-2026-0001",
          studentId: student1.userId,
          title: "فاتورة رسوم دبلوم تطوير تطبيقات الويب الشامل",
          amount: 350.0,
          tax: 0.0,
          discount: 0.0,
          total: 350.0,
          paidAmount: 350.0,
          status: "paid",
          dueDate: new Date("2026-11-10"),
          issuedAt: new Date("2026-11-01"),
          notes: "تم السداد بالكامل",
        },
      });

      await prisma.paymentReceipt.create({
        data: {
          institutionId,
          invoiceId: inv1.id,
          receiptNumber: "REC-2026-0001",
          amount: 350.0,
          paymentMethod: "bank_transfer",
          paidAt: new Date("2026-11-01"),
          notes: "إيصال سداد رسوم الدورة عبر التحويل البنكي",
        },
      });
    }

    if (student2) {
      const inv2 = await prisma.invoice.create({
        data: {
          institutionId,
          invoiceNumber: "INV-2026-0002",
          studentId: student2.userId,
          title: "فاتورة رسوم دبلوم تطوير تطبيقات الويب الشامل",
          amount: 350.0,
          tax: 0.0,
          discount: 0.0,
          total: 350.0,
          paidAmount: 175.0,
          status: "partial",
          dueDate: new Date("2026-11-25"),
          issuedAt: new Date("2026-11-02"),
          notes: "متبقي 175$ يستحق في نهاية الشهر",
        },
      });

      await prisma.paymentReceipt.create({
        data: {
          institutionId,
          invoiceId: inv2.id,
          receiptNumber: "REC-2026-0002",
          amount: 175.0,
          paymentMethod: "cash",
          paidAt: new Date("2026-11-02"),
          notes: "دفعة نقدية أولى 50%",
        },
      });
    }
  }

  // 11. CRM Module (Registration requests, Inquiries, Communication Logs)
  const existingRequests = await prisma.courseRegistrationRequest.count({
    where: { institutionId },
  });

  if (existingRequests === 0) {
    const req1 = await prisma.courseRegistrationRequest.create({
      data: {
        institutionId,
        courseId: course2.id,
        studentId: students[0]?.userId,
        applicantName: students[0]?.user.name || "حنان صالح",
        applicantEmail: students[0]?.user.email || "hanan@adaptive.local",
        applicantPhone: students[0]?.user.phoneNumber || "+967770000003",
        status: "under_review",
        notes: "الطالبة مهتمة بالانضمام لشعبة الذكاء الاصطناعي المسائية بعد اجتياز دبلوم الويب.",
      },
    });

    const req2 = await prisma.courseRegistrationRequest.create({
      data: {
        institutionId,
        courseId: course1.id,
        applicantName: "عمر سالم العريقي",
        applicantEmail: "omar.salem@example.com",
        applicantPhone: "+967771234567",
        status: "pending",
        notes: "طلب تسجيل جديد وارد عبر موقع المنصة - يفضل الدوام المسائي.",
      },
    });

    const req3 = await prisma.courseRegistrationRequest.create({
      data: {
        institutionId,
        courseId: course3.id,
        applicantName: "ريم عبد الله الحمادي",
        applicantEmail: "reem.hammadi@example.com",
        applicantPhone: "+967772345678",
        status: "contacted",
        notes: "تم التواصل هاتفياً لشرح مفردات دورة التحول الرقمي والتوقيت.",
      },
    });

    // Inquiries
    const inq1 = await prisma.crmInquiry.create({
      data: {
        institutionId,
        name: "خالد محمد باوزير",
        email: "khaled.bawazir@example.com",
        phone: "+967773456789",
        subject: "استفسار بخصوص الشهادات المعتمدة والاختبارات الدولية",
        message: "السلام عليكم، هل الشهادات الممنوحة في دبلوم الويب معتمدة من وزارة التعليم الفني، وهل تؤهل للاختبارات المهنية؟",
        status: "in_progress",
        response: "أهلاً بك خالد، نعم جميع شهاداتنا معتمدة وموثقة رسمياً وتؤهل لسوق العمل والاختبارات المهنية.",
      },
    });

    const inq2 = await prisma.crmInquiry.create({
      data: {
        institutionId,
        name: "سارة يحيى الكبسي",
        email: "sarah.kibsi@example.com",
        phone: "+967774567890",
        subject: "مواعيد الشعبة القادمة لمسار علم البيانات",
        message: "أود الاستفسار عن إمكانية فتح شعبة أيام الجمعة والسبت لمسار الذكاء الاصطناعي والبيانات للموظفين.",
        status: "new",
      },
    });

    // CRM Activity Logs
    await prisma.crmActivityLog.createMany({
      data: [
        {
          institutionId,
          requestId: req1.id,
          type: "note",
          details: "تم تدقيق بيانات الطالبة وسجلها الأكاديمي، المرشحة مؤهلة للدورة.",
          performedBy: "أحمد منصور (المنسق الأكاديمي)",
        },
        {
          institutionId,
          requestId: req3.id,
          type: "call",
          details: "مكالمة هاتفية مع المتقدمة ريم، وأبدت رغبتها في التسجيل النهائي مطلع الأسبوع القادم.",
          performedBy: "فريق القبول والتسجيل",
        },
        {
          institutionId,
          inquiryId: inq1.id,
          type: "email",
          details: "تم إرسال بروشور الاعتمادات ونماذج الشهادات للمستفسر عبر البريد الإلكتروني.",
          performedBy: "خدمة العملاء",
        },
      ],
    });
  }

  console.log("Institution ERP foundational seed completed successfully!");
}

seedInstitutionErp()
  .catch((e) => {
    console.error("Error seeding Institution ERP:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

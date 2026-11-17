import { prisma } from "@/lib/db/prisma";
import type {
  InstitutionProfileData,
  InstitutionDashboardStatsData,
} from "@/types/institution";

export async function resolveInstitutionId(userId?: number): Promise<number> {
  if (userId) {
    const inst = await prisma.institution.findUnique({
      where: { userId },
    });
    if (inst) return inst.userId;
  }

  // Fallback: fetch the first institution in DB (useful for dev / demo)
  const firstInst = await prisma.institution.findFirst({
    orderBy: { userId: "asc" },
  });

  if (!firstInst) {
    throw new Error("No institution found. Please register an institution account.");
  }

  return firstInst.userId;
}

// ----------------------------------------------------
// Dashboard & Profile
// ----------------------------------------------------

export async function getInstitutionDashboardStats(
  institutionId: number,
): Promise<InstitutionDashboardStatsData> {
  const [
    totalCourses,
    totalBatches,
    totalStudents,
    totalInstructors,
    totalEmployees,
    pendingRequests,
    newInquiries,
    activeEnrollments,
    revenueAgg,
  ] = await Promise.all([
    prisma.course.count({ where: { institutionId } }),
    prisma.courseBatch.count({
      where: { course: { institutionId }, status: "active" },
    }),
    prisma.student.count({ where: { institutionId } }),
    prisma.instructor.count({ where: { institutionId } }),
    prisma.employee.count({ where: { institutionId, status: "active" } }),
    prisma.courseRegistrationRequest.count({
      where: { institutionId, status: { in: ["pending", "under_review", "contacted"] } },
    }),
    prisma.crmInquiry.count({
      where: { institutionId, status: { in: ["new", "in_progress"] } },
    }),
    prisma.courseEnrollment.count({
      where: { institutionId, status: "active" },
    }),
    prisma.financialTransaction.aggregate({
      where: {
        institutionId,
        type: "revenue",
      },
      _sum: { amount: true },
    }),
  ]);

  return {
    totalCourses,
    totalBatches,
    totalStudents,
    totalInstructors,
    totalEmployees,
    monthlyRevenue: Number(revenueAgg._sum.amount ?? 0),
    pendingRequests,
    newInquiries,
    activeEnrollments,
  };
}

export async function getInstitutionProfile(institutionId: number): Promise<InstitutionProfileData | null> {
  const inst = await prisma.institution.findUnique({
    where: { userId: institutionId },
    include: { user: true },
  });

  if (!inst) return null;

  return {
    userId: inst.userId,
    name: inst.user.name || inst.user.username,
    username: inst.user.username,
    email: inst.user.email,
    phoneNumber: inst.user.phoneNumber,
    commercialRegistryNo: inst.commercialRegistryNo,
    contactPersonName: inst.contactPersonName,
    subscriptionPlan: inst.subscriptionPlan,
    phone: inst.phone,
    address: inst.address,
    website: inst.website,
    description: inst.description,
  };
}

export async function updateInstitutionProfile(
  institutionId: number,
  data: {
    name?: string;
    contactPersonName?: string;
    commercialRegistryNo?: string;
    phone?: string;
    address?: string;
    website?: string;
    description?: string;
  },
) {
  if (data.name) {
    await prisma.user.update({
      where: { id: institutionId },
      data: { name: data.name },
    });
  }

  return prisma.institution.update({
    where: { userId: institutionId },
    data: {
      contactPersonName: data.contactPersonName,
      commercialRegistryNo: data.commercialRegistryNo,
      phone: data.phone,
      address: data.address,
      website: data.website,
      description: data.description,
    },
    include: { user: true },
  });
}

// ----------------------------------------------------
// Student Management
// ----------------------------------------------------

export async function listInstitutionStudents(
  institutionId: number,
  search?: string,
) {
  const where: any = {
    institutionId,
  };

  if (search) {
    where.user = {
      OR: [
        { name: { contains: search } },
        { username: { contains: search } },
        { email: { contains: search } },
        { phoneNumber: { contains: search } },
      ],
    };
  }

  const students = await prisma.student.findMany({
    where,
    include: {
      user: {
        select: {
          id: true,
          name: true,
          username: true,
          email: true,
          phoneNumber: true,
          createdAt: true,
          profileImageUrl: true,
        },
      },
      courseEnrollments: {
        where: { institutionId },
        include: {
          course: { select: { title: true, code: true } },
          batch: { select: { name: true } },
        },
      },
      attendances: {
        where: { institutionId },
        orderBy: { date: "desc" },
        take: 5,
      },
    },
    orderBy: { userId: "desc" },
  });

  return students.map((std) => ({
    userId: std.userId,
    name: std.user.name || std.user.username,
    username: std.user.username,
    email: std.user.email,
    phoneNumber: std.user.phoneNumber,
    academicId: std.academicId,
    major: std.major,
    academicLevel: std.academicLevel,
    registeredAt: std.user.createdAt,
    enrollmentsCount: std.courseEnrollments.length,
    activeCourses: std.courseEnrollments.map((e) => e.course.title),
    enrollments: std.courseEnrollments.map((e) => ({
      id: e.id,
      courseId: e.courseId,
      courseTitle: e.course.title,
      batchName: e.batch?.name ?? "عام",
      status: e.status,
      completionRate: e.completionRate,
      finalGrade: e.finalGrade,
      paymentStatus: e.paymentStatus,
    })),
  }));
}

export async function enrollStudentInCourse(data: {
  institutionId: number;
  studentId: number;
  courseId: number;
  batchId?: number;
}) {
  // Ensure student has institutionId set
  await prisma.student.update({
    where: { userId: data.studentId },
    data: { institutionId: data.institutionId },
  });

  return prisma.courseEnrollment.upsert({
    where: {
      courseId_studentId_batchId: {
        courseId: data.courseId,
        studentId: data.studentId,
        batchId: data.batchId || 0,
      },
    },
    update: {
      institutionId: data.institutionId,
      status: "active",
    },
    create: {
      institutionId: data.institutionId,
      courseId: data.courseId,
      batchId: data.batchId || null,
      studentId: data.studentId,
      status: "active",
      completionRate: 0,
      paymentStatus: "pending",
    },
  });
}

export async function recordStudentAttendance(
  institutionId: number,
  data: {
    studentId: number;
    batchId?: number;
    enrollmentId?: number;
    date: Date;
    status: string;
    notes?: string;
  },
) {
  return prisma.studentAttendance.create({
    data: {
      institutionId,
      studentId: data.studentId,
      batchId: data.batchId || null,
      enrollmentId: data.enrollmentId || null,
      date: data.date,
      status: data.status,
      notes: data.notes || null,
    },
  });
}

export async function listStudentAttendances(
  institutionId: number,
  filters?: { batchId?: number; studentId?: number; date?: Date },
) {
  const where: any = { institutionId };
  if (filters?.batchId) where.batchId = filters.batchId;
  if (filters?.studentId) where.studentId = filters.studentId;
  if (filters?.date) where.date = filters.date;

  return prisma.studentAttendance.findMany({
    where,
    include: {
      student: {
        include: { user: { select: { name: true, username: true } } },
      },
      batch: { select: { name: true, code: true } },
    },
    orderBy: { date: "desc" },
  });
}

export async function updateStudentEnrollmentProgress(
  enrollmentId: number,
  data: {
    completionRate?: number;
    finalGrade?: number;
    paymentStatus?: string;
    status?: string;
  },
) {
  return prisma.courseEnrollment.update({
    where: { id: enrollmentId },
    data,
  });
}

// ----------------------------------------------------
// Trainer Management
// ----------------------------------------------------

export async function listInstitutionTrainers(institutionId: number) {
  const trainers = await prisma.instructor.findMany({
    where: { institutionId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          username: true,
          email: true,
          phoneNumber: true,
          profileImageUrl: true,
        },
      },
      courses: {
        select: { id: true, title: true, code: true },
      },
      batches: {
        where: { status: "active" },
        select: { id: true, name: true, scheduleDays: true, scheduleTime: true },
      },
      evaluations: {
        orderBy: { createdAt: "desc" },
      },
      trainerSchedules: true,
    },
    orderBy: { userId: "desc" },
  });

  return trainers.map((t) => {
    const avgRating =
      t.evaluations.length > 0
        ? t.evaluations.reduce((acc, curr) => acc + curr.rating, 0) /
          t.evaluations.length
        : 5.0;

    return {
      userId: t.userId,
      name: t.user.name || t.user.username,
      username: t.user.username,
      email: t.user.email,
      phoneNumber: t.user.phoneNumber,
      academicId: t.academicId,
      instructorType: t.instructorType,
      coursesCount: t.courses.length,
      activeBatches: t.batches.map((b) => b.name),
      averageRating: Number(avgRating.toFixed(1)),
      schedulesCount: t.trainerSchedules.length,
      evaluations: t.evaluations,
    };
  });
}

export async function getTrainerSchedules(
  institutionId: number,
  trainerId?: number,
) {
  const where: any = { institutionId };
  if (trainerId) where.trainerId = trainerId;

  return prisma.trainerSchedule.findMany({
    where,
    include: {
      trainer: {
        include: { user: { select: { name: true } } },
      },
      course: { select: { title: true, code: true } },
      batch: { select: { name: true } },
    },
    orderBy: { dayOfWeek: "asc" },
  });
}

export async function createTrainerSchedule(
  institutionId: number,
  data: {
    trainerId: number;
    courseId?: number;
    batchId?: number;
    dayOfWeek: string;
    startTime: string;
    endTime: string;
    location?: string;
    notes?: string;
  },
) {
  return prisma.trainerSchedule.create({
    data: {
      institutionId,
      trainerId: data.trainerId,
      courseId: data.courseId || null,
      batchId: data.batchId || null,
      dayOfWeek: data.dayOfWeek,
      startTime: data.startTime,
      endTime: data.endTime,
      location: data.location || null,
      notes: data.notes || null,
    },
  });
}

export async function getTrainerEvaluations(
  institutionId: number,
  trainerId?: number,
) {
  const where: any = { institutionId };
  if (trainerId) where.trainerId = trainerId;

  return prisma.trainerEvaluation.findMany({
    where,
    include: {
      trainer: {
        include: { user: { select: { name: true } } },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createTrainerEvaluation(
  institutionId: number,
  data: {
    trainerId: number;
    period: string;
    rating: number;
    feedback?: string;
    evaluatedBy?: string;
  },
) {
  return prisma.trainerEvaluation.create({
    data: {
      institutionId,
      trainerId: data.trainerId,
      period: data.period,
      rating: data.rating,
      feedback: data.feedback || null,
      evaluatedBy: data.evaluatedBy || "إدارة المؤسسة",
    },
  });
}

// ----------------------------------------------------
// Human Resources (HR)
// ----------------------------------------------------

export async function listEmployees(institutionId: number) {
  const employees = await prisma.employee.findMany({
    where: { institutionId },
    include: {
      payrolls: {
        orderBy: { year: "desc" },
        take: 3,
      },
      leaves: {
        orderBy: { createdAt: "desc" },
        take: 3,
      },
    },
    orderBy: { id: "desc" },
  });

  return employees.map((emp) => ({
    ...emp,
    basicSalary: Number(emp.basicSalary),
  }));
}

export async function createEmployee(
  institutionId: number,
  data: {
    fullName: string;
    email?: string;
    phoneNumber?: string;
    nationalId?: string;
    jobTitle: string;
    department?: string;
    employmentType?: string;
    basicSalary?: number;
    hireDate?: Date;
  },
) {
  return prisma.employee.create({
    data: {
      institutionId,
      fullName: data.fullName,
      email: data.email || null,
      phoneNumber: data.phoneNumber || null,
      nationalId: data.nationalId || null,
      jobTitle: data.jobTitle,
      department: data.department || null,
      employmentType: data.employmentType || "full_time",
      basicSalary: data.basicSalary ?? 0,
      hireDate: data.hireDate || new Date(),
      status: "active",
    },
  });
}

export async function updateEmployee(
  id: number,
  data: {
    fullName?: string;
    email?: string;
    phoneNumber?: string;
    jobTitle?: string;
    department?: string;
    basicSalary?: number;
    status?: string;
  },
) {
  return prisma.employee.update({
    where: { id },
    data,
  });
}

export async function listEmployeeLeaves(institutionId: number) {
  return prisma.employeeLeave.findMany({
    where: { institutionId },
    include: {
      employee: {
        select: { fullName: true, jobTitle: true, department: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createEmployeeLeave(
  institutionId: number,
  data: {
    employeeId: number;
    leaveType: string;
    startDate: Date;
    endDate: Date;
    reason?: string;
  },
) {
  return prisma.employeeLeave.create({
    data: {
      institutionId,
      employeeId: data.employeeId,
      leaveType: data.leaveType,
      startDate: data.startDate,
      endDate: data.endDate,
      reason: data.reason || null,
      status: "pending",
    },
  });
}

export async function updateLeaveStatus(
  leaveId: number,
  status: "approved" | "rejected",
) {
  return prisma.employeeLeave.update({
    where: { id: leaveId },
    data: { status },
  });
}

export async function listPayrolls(
  institutionId: number,
  filters?: { month?: number; year?: number },
) {
  const where: any = { institutionId };
  if (filters?.month) where.month = filters.month;
  if (filters?.year) where.year = filters.year;

  const records = await prisma.payrollRecord.findMany({
    where,
    include: {
      employee: {
        select: { fullName: true, jobTitle: true, department: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return records.map((p) => ({
    ...p,
    basicSalary: Number(p.basicSalary),
    allowances: Number(p.allowances),
    deductions: Number(p.deductions),
    netSalary: Number(p.netSalary),
  }));
}

export async function createPayroll(
  institutionId: number,
  data: {
    employeeId: number;
    month: number;
    year: number;
    basicSalary: number;
    allowances?: number;
    deductions?: number;
    notes?: string;
  },
) {
  const allowances = data.allowances ?? 0;
  const deductions = data.deductions ?? 0;
  const netSalary = data.basicSalary + allowances - deductions;

  return prisma.payrollRecord.create({
    data: {
      institutionId,
      employeeId: data.employeeId,
      month: data.month,
      year: data.year,
      basicSalary: data.basicSalary,
      allowances,
      deductions,
      netSalary,
      paymentStatus: "pending",
      notes: data.notes || null,
    },
  });
}

export async function updatePayrollStatus(
  payrollId: number,
  paymentStatus: "paid" | "pending",
) {
  const payroll = await prisma.payrollRecord.update({
    where: { id: payrollId },
    data: {
      paymentStatus,
      paidAt: paymentStatus === "paid" ? new Date() : null,
    },
    include: { employee: true },
  });

  // If marked as paid, record an expense financial transaction automatically!
  if (paymentStatus === "paid") {
    await prisma.financialTransaction.create({
      data: {
        institutionId: payroll.institutionId,
        type: "expense",
        category: "رواتب ومستحقات الموظفين",
        amount: payroll.netSalary,
        paymentMethod: "bank_transfer",
        reference: `PAY-${payroll.year}-${payroll.month}-${payroll.id}`,
        description: `صرف راتب الموظف ${payroll.employee.fullName} لشهر ${payroll.month}/${payroll.year}`,
      },
    });
  }

  return payroll;
}

// ----------------------------------------------------
// Financial Management
// ----------------------------------------------------

export async function listTransactions(
  institutionId: number,
  filters?: { type?: string; category?: string },
) {
  const where: any = { institutionId };
  if (filters?.type && filters.type !== "all") where.type = filters.type;
  if (filters?.category && filters.category !== "all") where.category = filters.category;

  const txs = await prisma.financialTransaction.findMany({
    where,
    orderBy: { transactionDate: "desc" },
  });

  return txs.map((t) => ({
    ...t,
    amount: Number(t.amount),
  }));
}

export async function createTransaction(
  institutionId: number,
  data: {
    type: "revenue" | "expense";
    category: string;
    amount: number;
    paymentMethod: string;
    reference?: string;
    description?: string;
    transactionDate?: Date;
  },
) {
  return prisma.financialTransaction.create({
    data: {
      institutionId,
      type: data.type,
      category: data.category,
      amount: data.amount,
      paymentMethod: data.paymentMethod,
      reference: data.reference || null,
      description: data.description || null,
      transactionDate: data.transactionDate || new Date(),
    },
  });
}

export async function listInvoices(
  institutionId: number,
  status?: string,
) {
  const where: any = { institutionId };
  if (status && status !== "all") where.status = status;

  const invoices = await prisma.invoice.findMany({
    where,
    include: {
      student: {
        include: { user: { select: { name: true, username: true, email: true } } },
      },
      receipts: true,
    },
    orderBy: { issuedAt: "desc" },
  });

  return invoices.map((inv) => ({
    ...inv,
    amount: Number(inv.amount),
    tax: Number(inv.tax),
    discount: Number(inv.discount),
    total: Number(inv.total),
    paidAmount: Number(inv.paidAmount),
    studentName: inv.student?.user?.name || inv.student?.user?.username || null,
  }));
}

export async function createInvoice(
  institutionId: number,
  data: {
    studentId?: number;
    enrollmentId?: number;
    title: string;
    amount: number;
    tax?: number;
    discount?: number;
    dueDate?: Date;
    notes?: string;
  },
) {
  const tax = data.tax ?? 0;
  const discount = data.discount ?? 0;
  const total = data.amount + tax - discount;
  const count = await prisma.invoice.count({ where: { institutionId } });
  const invoiceNumber = `INV-${new Date().getFullYear()}-${(count + 1).toString().padStart(4, "0")}`;

  return prisma.invoice.create({
    data: {
      institutionId,
      invoiceNumber,
      studentId: data.studentId || null,
      enrollmentId: data.enrollmentId || null,
      title: data.title,
      amount: data.amount,
      tax,
      discount,
      total,
      paidAmount: 0,
      status: "unpaid",
      dueDate: data.dueDate || null,
      notes: data.notes || null,
    },
  });
}

export async function recordPaymentReceipt(
  institutionId: number,
  data: {
    invoiceId: number;
    amount: number;
    paymentMethod: string;
    notes?: string;
  },
) {
  const count = await prisma.paymentReceipt.count({ where: { institutionId } });
  const receiptNumber = `REC-${new Date().getFullYear()}-${(count + 1).toString().padStart(4, "0")}`;

  const receipt = await prisma.paymentReceipt.create({
    data: {
      institutionId,
      invoiceId: data.invoiceId,
      receiptNumber,
      amount: data.amount,
      paymentMethod: data.paymentMethod,
      notes: data.notes || null,
    },
  });

  // Update invoice paidAmount and status
  const invoice = await prisma.invoice.findUnique({
    where: { id: data.invoiceId },
    include: { receipts: true, student: { include: { user: true } } },
  });

  if (invoice) {
    const totalPaid = invoice.receipts.reduce(
      (acc, r) => acc + Number(r.amount),
      0,
    );
    const total = Number(invoice.total);
    const newStatus =
      totalPaid >= total ? "paid" : totalPaid > 0 ? "partial" : "unpaid";

    await prisma.invoice.update({
      where: { id: invoice.id },
      data: {
        paidAmount: totalPaid,
        status: newStatus,
      },
    });

    // Also record automatic Revenue transaction!
    await prisma.financialTransaction.create({
      data: {
        institutionId,
        type: "revenue",
        category: "تحصيل رسوم دراسية",
        amount: data.amount,
        paymentMethod: data.paymentMethod,
        reference: receiptNumber,
        description: `سداد فاتورة رقم ${invoice.invoiceNumber} - ${invoice.title}`,
      },
    });
  }

  return receipt;
}

export async function getFinancialSummary(institutionId: number) {
  const [revenues, expenses, invoices] = await Promise.all([
    prisma.financialTransaction.aggregate({
      where: { institutionId, type: "revenue" },
      _sum: { amount: true },
    }),
    prisma.financialTransaction.aggregate({
      where: { institutionId, type: "expense" },
      _sum: { amount: true },
    }),
    prisma.invoice.findMany({
      where: { institutionId },
      select: { total: true, paidAmount: true, status: true },
    }),
  ]);

  const totalRevenue = Number(revenues._sum.amount ?? 0);
  const totalExpense = Number(expenses._sum.amount ?? 0);
  const netIncome = totalRevenue - totalExpense;

  let totalReceivables = 0;
  for (const inv of invoices) {
    const remaining = Number(inv.total) - Number(inv.paidAmount);
    if (remaining > 0) {
      totalReceivables += remaining;
    }
  }

  return {
    totalRevenue,
    totalExpense,
    netIncome,
    totalReceivables,
  };
}

// ----------------------------------------------------
// CRM Module (Integrated with Student Portal)
// ----------------------------------------------------

export async function listRegistrationRequests(
  institutionId: number,
  status?: string,
) {
  const where: any = { institutionId };
  if (status && status !== "all") where.status = status;

  return prisma.courseRegistrationRequest.findMany({
    where,
    include: {
      course: { select: { id: true, title: true, code: true, price: true } },
      batch: { select: { id: true, name: true, scheduleDays: true, scheduleTime: true } },
      student: {
        include: { user: { select: { name: true, email: true, phoneNumber: true } } },
      },
      activityLogs: {
        orderBy: { createdAt: "desc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function updateRegistrationRequestStatus(
  institutionId: number,
  requestId: number,
  data: {
    status: "pending" | "contacted" | "under_review" | "approved" | "rejected";
    notes?: string;
    rejectionReason?: string;
    batchId?: number;
  },
) {
  const request = await prisma.courseRegistrationRequest.findUnique({
    where: { id: requestId },
    include: { course: true, student: { include: { user: true } } },
  });

  if (!request) {
    throw new Error("Registration request not found.");
  }

  const updatedRequest = await prisma.courseRegistrationRequest.update({
    where: { id: requestId },
    data: {
      status: data.status,
      notes: data.notes !== undefined ? data.notes : request.notes,
      rejectionReason: data.rejectionReason || null,
      batchId: data.batchId !== undefined ? data.batchId : request.batchId,
    },
  });

  // Log CRM Activity
  await prisma.crmActivityLog.create({
    data: {
      institutionId,
      requestId,
      type: "status_change",
      details: `تغيير حالة طلب التسجيل إلى: ${data.status} ${data.notes ? `(${data.notes})` : ""}`,
      performedBy: "إدارة المؤسسة",
    },
  });

  // CRITICAL REQUIREMENT:
  // "عند قبول طلب التسجيل، يتم ربط الطالب بالدورة وإنشاء التسجيل الفعلي دون تكرار بياناته."
  if (data.status === "approved") {
    let studentUserId = request.studentId;

    // If request was from an unauthenticated applicant with an existing user matching email/phone
    if (!studentUserId && request.applicantEmail) {
      const existingUser = await prisma.user.findFirst({
        where: { email: request.applicantEmail },
        include: { student: true },
      });
      if (existingUser?.student) {
        studentUserId = existingUser.id;
      }
    }

    if (studentUserId) {
      // 1. Link student to institution
      await prisma.student.update({
        where: { userId: studentUserId },
        data: { institutionId },
      });

      // 2. Create actual course enrollment
      const enrollment = await prisma.courseEnrollment.upsert({
        where: {
          courseId_studentId_batchId: {
            courseId: request.courseId,
            studentId: studentUserId,
            batchId: data.batchId || request.batchId || 0,
          },
        },
        update: {
          institutionId,
          status: "active",
        },
        create: {
          institutionId,
          courseId: request.courseId,
          batchId: data.batchId || request.batchId || null,
          studentId: studentUserId,
          status: "active",
          completionRate: 0,
          paymentStatus: "pending",
        },
      });

      // 3. Create initial course fee invoice if course is paid
      const coursePrice = Number(request.course.price);
      if (coursePrice > 0) {
        const count = await prisma.invoice.count({ where: { institutionId } });
        const invoiceNumber = `INV-${new Date().getFullYear()}-${(count + 1).toString().padStart(4, "0")}`;

        await prisma.invoice.create({
          data: {
            institutionId,
            invoiceNumber,
            studentId: studentUserId,
            enrollmentId: enrollment.id,
            title: `رسوم دورة: ${request.course.title}`,
            amount: coursePrice,
            tax: 0,
            discount: 0,
            total: coursePrice,
            paidAmount: 0,
            status: "unpaid",
            notes: `فاتورة تم إنشاؤها تلقائياً عند اعتماد طلب التسجيل #${requestId}`,
          },
        });
      }
    }
  }

  return updatedRequest;
}

export async function listCrmInquiries(
  institutionId: number,
  status?: string,
) {
  const where: any = { institutionId };
  if (status && status !== "all") where.status = status;

  return prisma.crmInquiry.findMany({
    where,
    include: {
      activityLogs: {
        orderBy: { createdAt: "desc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function replyToCrmInquiry(
  institutionId: number,
  inquiryId: number,
  data: {
    response: string;
    status?: "new" | "in_progress" | "resolved" | "closed";
  },
) {
  const inquiry = await prisma.crmInquiry.update({
    where: { id: inquiryId },
    data: {
      response: data.response,
      status: data.status || "resolved",
    },
  });

  await prisma.crmActivityLog.create({
    data: {
      institutionId,
      inquiryId,
      type: "response",
      details: `تم الرد على الاستفسار: ${data.response.substring(0, 80)}...`,
      performedBy: "فريق خدمة العملاء",
    },
  });

  return inquiry;
}

export async function submitPublicInquiry(data: {
  institutionId: number;
  name: string;
  email?: string;
  phone?: string;
  subject: string;
  message: string;
  studentId?: number;
}) {
  return prisma.crmInquiry.create({
    data: {
      institutionId: data.institutionId,
      name: data.name,
      email: data.email || null,
      phone: data.phone || null,
      subject: data.subject,
      message: data.message,
      studentId: data.studentId || null,
      status: "new",
    },
  });
}

export async function addCrmActivityLog(
  institutionId: number,
  data: {
    requestId?: number;
    inquiryId?: number;
    type: string;
    details: string;
    performedBy?: string;
  },
) {
  return prisma.crmActivityLog.create({
    data: {
      institutionId,
      requestId: data.requestId || null,
      inquiryId: data.inquiryId || null,
      type: data.type,
      details: data.details,
      performedBy: data.performedBy || "إدارة المؤسسة",
    },
  });
}

import "dotenv/config";
import { prisma } from "../lib/db/prisma";
import {
  resolveInstitutionId,
  getInstitutionDashboardStats,
  getInstitutionProfile,
  updateInstitutionProfile,
  listInstitutionStudents,
  enrollStudentInCourse,
  recordStudentAttendance,
  listStudentAttendances,
  updateStudentEnrollmentProgress,
  listInstitutionTrainers,
  getTrainerSchedules,
  createTrainerSchedule,
  getTrainerEvaluations,
  createTrainerEvaluation,
  listEmployees,
  createEmployee,
  listEmployeeLeaves,
  createEmployeeLeave,
  updateLeaveStatus,
  listPayrolls,
  createPayroll,
  updatePayrollStatus,
  listTransactions,
  createTransaction,
  listInvoices,
  createInvoice,
  recordPaymentReceipt,
  getFinancialSummary,
  listRegistrationRequests,
  updateRegistrationRequestStatus,
  listCrmInquiries,
  replyToCrmInquiry,
  submitPublicInquiry,
} from "../services/institution-service";
import {
  listCourses,
  getCourseById,
  createCourse,
  createBatch,
  listBatches,
  submitRegistrationRequest,
} from "../services/course-service";

async function runTests() {
  console.log("==========================================");
  console.log("STARTING INSTITUTION ERP VERIFICATION TEST");
  console.log("==========================================");

  // 1. Resolve institution
  const institutionId = await resolveInstitutionId();
  console.log(`[PASS] 1. Institution Resolved with ID: ${institutionId}`);

  // 2. Test Dashboard Stats
  const stats = await getInstitutionDashboardStats(institutionId);
  console.log("[PASS] 2. Dashboard Stats retrieved:", {
    totalCourses: stats.totalCourses,
    totalBatches: stats.totalBatches,
    totalStudents: stats.totalStudents,
    totalEmployees: stats.totalEmployees,
    monthlyRevenue: stats.monthlyRevenue,
    pendingRequests: stats.pendingRequests,
  });

  // 3. Test Institution Profile
  const profile = await getInstitutionProfile(institutionId);
  console.log(`[PASS] 3. Institution Profile: ${profile?.name} - ${profile?.phone}`);

  // 4. Test Course Management (Shared)
  const courses = await listCourses({ institutionId });
  console.log(`[PASS] 4. Courses listed: ${courses.length} courses found`);
  const firstCourse = courses[0];
  if (!firstCourse) throw new Error("No course found to test batches");

  const batches = await listBatches(firstCourse.id);
  console.log(`[PASS] 4b. Course Batches for '${firstCourse.title}': ${batches.length} batches`);

  // 5. Test Student Management & Attendance
  const students = await listInstitutionStudents(institutionId);
  console.log(`[PASS] 5. Students listed: ${students.length} students enrolled`);
  const firstStudent = students[0];

  if (firstStudent) {
    const attendance = await recordStudentAttendance(institutionId, {
      studentId: firstStudent.userId,
      batchId: batches[0]?.id,
      date: new Date(),
      status: "present",
      notes: "اختبار حضور ناجح",
    });
    console.log(`[PASS] 5b. Attendance recorded successfully: ID ${attendance.id}`);
  }

  // 6. Test Trainer Management
  const trainers = await listInstitutionTrainers(institutionId);
  console.log(`[PASS] 6. Trainers listed: ${trainers.length} trainers found`);

  const schedules = await getTrainerSchedules(institutionId);
  console.log(`[PASS] 6b. Trainer schedules: ${schedules.length} slots`);

  // 7. Test HR Module
  const employees = await listEmployees(institutionId);
  console.log(`[PASS] 7. HR Employees: ${employees.length} employees`);

  const leaves = await listEmployeeLeaves(institutionId);
  console.log(`[PASS] 7b. HR Leaves: ${leaves.length} leave records`);

  const payrolls = await listPayrolls(institutionId);
  console.log(`[PASS] 7c. HR Payrolls: ${payrolls.length} payroll records`);

  // 8. Test Finance Module
  const financeSummary = await getFinancialSummary(institutionId);
  console.log("[PASS] 8. Financial Summary:", financeSummary);

  const invoices = await listInvoices(institutionId);
  console.log(`[PASS] 8b. Invoices listed: ${invoices.length} invoices found`);

  // 9. Test CRM & Student Flow Integration:
  // "عند قبول طلب التسجيل، يتم ربط الطالب بالدورة وإنشاء التسجيل الفعلي دون تكرار بياناته."
  console.log("[TEST] 9. Testing Student Course Registration Flow -> CRM -> Auto Enrollment...");

  if (firstStudent) {
    // Student submits registration request
    const regReq = await submitRegistrationRequest({
      courseId: firstCourse.id,
      batchId: batches[0]?.id,
      studentId: firstStudent.userId,
      applicantName: firstStudent.name || "طالب تجريبي",
      applicantEmail: firstStudent.email || "test.student@example.com",
      applicantPhone: firstStudent.phoneNumber || "+967770000003",
      notes: "أرغب بالانضمام لهذه الشعبة",
    });
    console.log(`[PASS] 9a. Course Registration Request submitted from student portal: Request #${regReq.id}`);

    // Institution accepts the request
    const approved = await updateRegistrationRequestStatus(
      institutionId,
      regReq.id,
      {
        status: "approved",
        notes: "تم قبولك رسمياً في الدورة",
      },
    );
    console.log(`[PASS] 9b. Request approved by institution: status = ${approved.status}`);

    // Verify student is now enrolled
    const updatedEnrollment = await prisma.courseEnrollment.findFirst({
      where: {
        courseId: firstCourse.id,
        studentId: firstStudent.userId,
      },
    });
    if (!updatedEnrollment) throw new Error("Enrollment was not created upon approval!");
    console.log(`[PASS] 9c. Enrollment confirmed in database with ID: ${updatedEnrollment.id}`);
  }

  // 10. Test CRM Inquiries
  const inquiries = await listCrmInquiries(institutionId);
  console.log(`[PASS] 10. CRM Inquiries: ${inquiries.length} inquiries found`);

  console.log("==========================================");
  console.log("ALL INSTITUTION ERP MODULES TESTED & PASSED!");
  console.log("==========================================");
}

runTests()
  .catch((err) => {
    console.error("TEST FAILED:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

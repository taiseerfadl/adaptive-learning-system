import { User } from "./user";
import { ApprovalStatus } from "./instructor";

/**
 * Institution — "يجب أن أرفع بيانات المؤسسة والتراخيص المطلوبة"
 * الفرق عن المدرب المستقل: "المؤسسة تستطيع منح شهادات معتمدة"
 */
export interface Institution extends User {
  accountType: "institution";
  institutionName: string;
  licenseFileUrl: string;
  officialAddress?: string;
  approvalStatus: ApprovalStatus;
  approvedAt?: string;
  reviewedBy?: string; // Admin ID
  canIssueAccreditedCertificates: true;
}

export interface InstitutionProfileData {
  userId: number;
  name: string;
  username: string;
  email: string | null;
  phoneNumber: string | null;
  commercialRegistryNo: string | null;
  contactPersonName: string;
  subscriptionPlan: string | null;
  phone: string | null;
  address: string | null;
  website: string | null;
  description: string | null;
}

export interface InstitutionDashboardStatsData {
  totalCourses: number;
  totalBatches: number;
  totalStudents: number;
  totalInstructors: number;
  totalEmployees: number;
  monthlyRevenue: number;
  pendingRequests: number;
  newInquiries: number;
  activeEnrollments: number;
}

export interface StudentRecord {
  userId: number;
  name: string | null;
  email: string | null;
  phoneNumber: string | null;
  academicId: string | null;
  major: string | null;
  academicLevel: string | null;
  registeredAt: Date | string;
  enrollmentsCount: number;
  activeCourses: string[];
}

export interface StudentAttendanceRecord {
  id: number;
  studentId: number;
  studentName: string;
  batchName?: string;
  date: string | Date;
  status: "present" | "absent" | "late" | "excused";
  notes?: string | null;
}

export interface TrainerRecord {
  userId: number;
  name: string | null;
  email: string | null;
  phoneNumber: string | null;
  academicId: string | null;
  instructorType: string | null;
  coursesCount: number;
  activeBatches: string[];
  averageRating: number;
}

export interface EmployeeRecord {
  id: number;
  fullName: string;
  email: string | null;
  phoneNumber: string | null;
  nationalId: string | null;
  jobTitle: string;
  department: string | null;
  employmentType: string;
  basicSalary: number;
  status: string;
  hireDate: string | Date;
}

export interface LeaveRecord {
  id: number;
  employeeId: number;
  employeeName: string;
  leaveType: string;
  startDate: string | Date;
  endDate: string | Date;
  reason: string | null;
  status: string;
  createdAt: string | Date;
}

export interface PayrollRecordData {
  id: number;
  employeeId: number;
  employeeName: string;
  jobTitle: string;
  month: number;
  year: number;
  basicSalary: number;
  allowances: number;
  deductions: number;
  netSalary: number;
  paymentStatus: string;
  paidAt: string | Date | null;
  notes: string | null;
}

export interface FinancialTransactionRecord {
  id: number;
  type: "revenue" | "expense";
  category: string;
  amount: number;
  paymentMethod: string;
  reference: string | null;
  description: string | null;
  transactionDate: string | Date;
}

export interface InvoiceRecord {
  id: number;
  invoiceNumber: string;
  studentId: number | null;
  studentName: string | null;
  title: string;
  amount: number;
  tax: number;
  discount: number;
  total: number;
  paidAmount: number;
  status: "paid" | "partial" | "unpaid";
  dueDate: string | Date | null;
  issuedAt: string | Date;
}

export interface CourseRegistrationRequestRecord {
  id: number;
  courseId: number;
  courseTitle: string;
  studentId: number | null;
  batchId: number | null;
  batchName?: string | null;
  applicantName: string;
  applicantEmail: string | null;
  applicantPhone: string | null;
  status: "pending" | "contacted" | "under_review" | "approved" | "rejected";
  notes: string | null;
  rejectionReason: string | null;
  createdAt: string | Date;
}

export interface CrmInquiryRecord {
  id: number;
  studentId: number | null;
  name: string;
  email: string | null;
  phone: string | null;
  subject: string;
  message: string;
  status: "new" | "in_progress" | "resolved" | "closed";
  response: string | null;
  createdAt: string | Date;
}

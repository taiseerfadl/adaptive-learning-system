export type PriceType = "free" | "paid";
export type CourseStatus = "draft" | "under_review" | "published" | "rejected" | "archived";

/**
 * Course — "هل الدورة مجانية أم مدفوعة؟ ثم أكتب اسم الدورة ووصفها وأهدافها"
 */
export interface Course {
  id: string | number;
  title: string;
  code?: string | null;
  description: string;
  goals?: string[];
  durationHours?: number;
  durationWeeks?: number;
  priceType: PriceType;
  price: number;
  status: CourseStatus;
  level?: string;
  category?: string | null;
  completionRequirement?: string;
  passingPercentage?: number;
  institutionId?: number | null;
  instructorId?: number | null;
  instructor?: {
    userId: number;
    user?: {
      name?: string | null;
    };
  } | null;
  batches?: CourseBatchItem[];
  _count?: {
    enrollments?: number;
    batches?: number;
  };
  createdByType?: "trainer" | "institution";
  createdById?: string;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface CourseBatchItem {
  id: number;
  courseId: number;
  instructorId?: number | null;
  name: string;
  code?: string | null;
  capacity: number;
  startDate?: string | Date | null;
  endDate?: string | Date | null;
  scheduleDays?: string | null;
  scheduleTime?: string | null;
  room?: string | null;
  status: string;
  instructor?: {
    userId: number;
    user?: {
      name?: string | null;
    };
  } | null;
  _count?: {
    enrollments?: number;
  };
}

export interface CreateCourseDTO {
  title: string;
  code?: string;
  description: string;
  goals?: string[];
  durationHours?: number;
  durationWeeks?: number;
  priceType: PriceType;
  price?: number;
  level?: string;
  category?: string | null;
  completionRequirement?: string;
  passingPercentage?: number;
  status?: CourseStatus;
  instructorId?: number | null;
}

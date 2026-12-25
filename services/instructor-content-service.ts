import { prisma } from "@/lib/db/prisma";
import { requireInstructorProfile } from "@/services/instructor-service";
import type {
  CreateLessonInput,
  CreateModuleInput,
  UpdateLessonInput,
  UpdateModuleInput,
} from "@/lib/validators/lesson-schema";
import {
  createCloudflareSignedPlayback,
  validateAndNormalizeYouTubeUrl,
} from "@/lib/video/video-hosting";
import {
  CoursePricingType,
  CourseStatus,
  EnrollmentStatus,
  LessonContentType,
  LessonLevelType,
  ModuleLevel,
  VideoProvider,
} from "@/generated/prisma/client";

export interface CourseLessonDTO {
  id: string;
  moduleId: string;
  courseId: string;
  title: string;
  topic: string | null;
  contentType: "text" | "video" | "file";
  textContent: string | null;
  videoProvider: "none" | "youtube" | "cloudflare_stream";
  videoUrl: string | null;
  cloudflareVideoUid: string | null;
  attachmentUrl: string | null;
  attachmentName: string | null;
  durationMinutes: number | null;
  isFreePreview: boolean;
  levelType: "basic" | "advanced";
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface CourseModuleDTO {
  id: string;
  courseId: string;
  title: string;
  level: "beginner" | "intermediate" | "advanced";
  order: number;
  quizAfterEveryNLessons: number;
  lessons: CourseLessonDTO[];
  createdAt: string;
  updatedAt: string;
}

function mapLevel(level: ModuleLevel): "beginner" | "intermediate" | "advanced" {
  if (level === ModuleLevel.INTERMEDIATE) return "intermediate";
  if (level === ModuleLevel.ADVANCED) return "advanced";
  return "beginner";
}

function toPrismaLevel(level?: "beginner" | "intermediate" | "advanced"): ModuleLevel {
  if (level === "intermediate") return ModuleLevel.INTERMEDIATE;
  if (level === "advanced") return ModuleLevel.ADVANCED;
  return ModuleLevel.BEGINNER;
}

function mapContentType(ct: LessonContentType): "text" | "video" | "file" {
  if (ct === LessonContentType.VIDEO) return "video";
  if (ct === LessonContentType.FILE) return "file";
  return "text";
}

function toPrismaContentType(ct?: "text" | "video" | "file"): LessonContentType {
  if (ct === "video") return LessonContentType.VIDEO;
  if (ct === "file") return LessonContentType.FILE;
  return LessonContentType.TEXT;
}

function mapVideoProvider(
  vp: VideoProvider,
): "none" | "youtube" | "cloudflare_stream" {
  if (vp === VideoProvider.YOUTUBE) return "youtube";
  if (vp === VideoProvider.CLOUDFLARE_STREAM) return "cloudflare_stream";
  return "none";
}

function serializeLesson(lesson: {
  id: number;
  moduleId: number;
  courseId: number;
  title: string;
  topic: string | null;
  contentType: LessonContentType;
  textContent: string | null;
  videoProvider: VideoProvider;
  videoUrl: string | null;
  cloudflareVideoUid: string | null;
  attachmentUrl: string | null;
  attachmentName: string | null;
  durationMinutes: number | null;
  isFreePreview: boolean;
  levelType: LessonLevelType;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}): CourseLessonDTO {
  return {
    id: String(lesson.id),
    moduleId: String(lesson.moduleId),
    courseId: String(lesson.courseId),
    title: lesson.title,
    topic: lesson.topic ?? null,
    contentType: mapContentType(lesson.contentType),
    textContent: lesson.textContent,
    videoProvider: mapVideoProvider(lesson.videoProvider),
    videoUrl: lesson.videoUrl,
    cloudflareVideoUid: lesson.cloudflareVideoUid,
    attachmentUrl: lesson.attachmentUrl,
    attachmentName: lesson.attachmentName,
    durationMinutes: lesson.durationMinutes,
    isFreePreview: lesson.isFreePreview,
    levelType: lesson.levelType === LessonLevelType.ADVANCED ? "advanced" : "basic",
    order: lesson.order,
    createdAt: lesson.createdAt.toISOString(),
    updatedAt: lesson.updatedAt.toISOString(),
  };
}

async function requireOwnedCourse(instructorUserId: number, courseId: number) {
  await requireInstructorProfile(instructorUserId);
  const course = await prisma.course.findFirst({
    where: {
      id: courseId,
      instructorId: instructorUserId,
      deletedAt: null,
    },
  });
  if (!course) throw new Error("COURSE_NOT_FOUND");
  return course;
}

export async function listCourseModulesAndLessons(
  instructorUserId: number,
  courseId: number,
) {
  const course = await requireOwnedCourse(instructorUserId, courseId);

  const modules = await prisma.courseModule.findMany({
    where: { courseId },
    include: {
      lessons: {
        orderBy: { order: "asc" },
      },
    },
    orderBy: { order: "asc" },
  });

  return {
    course: {
      id: String(course.id),
      title: course.title,
      pricingType:
        course.pricingType === CoursePricingType.PAID ? "paid" : "free",
    },
    modules: modules.map((m) => ({
      id: String(m.id),
      courseId: String(m.courseId),
      title: m.title,
      level: mapLevel(m.level),
      order: m.order,
      quizAfterEveryNLessons: m.quizAfterEveryNLessons,
      lessons: m.lessons.map(serializeLesson),
      createdAt: m.createdAt.toISOString(),
      updatedAt: m.updatedAt.toISOString(),
    })),
  };
}

export async function createCourseModule(
  instructorUserId: number,
  courseId: number,
  input: CreateModuleInput,
): Promise<CourseModuleDTO> {
  await requireOwnedCourse(instructorUserId, courseId);

  const nextOrder =
    input.order ??
    (await prisma.courseModule.count({ where: { courseId } })) + 1;

  const created = await prisma.courseModule.create({
    data: {
      courseId,
      title: input.title.trim(),
      level: toPrismaLevel(input.level),
      order: nextOrder,
      quizAfterEveryNLessons: input.quizAfterEveryNLessons ?? 0,
    },
    include: { lessons: true },
  });

  return {
    id: String(created.id),
    courseId: String(created.courseId),
    title: created.title,
    level: mapLevel(created.level),
    order: created.order,
    quizAfterEveryNLessons: created.quizAfterEveryNLessons,
    lessons: [],
    createdAt: created.createdAt.toISOString(),
    updatedAt: created.updatedAt.toISOString(),
  };
}

export async function updateCourseModule(
  instructorUserId: number,
  courseId: number,
  moduleId: number,
  input: UpdateModuleInput,
): Promise<CourseModuleDTO> {
  await requireOwnedCourse(instructorUserId, courseId);

  const existing = await prisma.courseModule.findFirst({
    where: { id: moduleId, courseId },
  });
  if (!existing) throw new Error("MODULE_NOT_FOUND");

  const updated = await prisma.courseModule.update({
    where: { id: moduleId },
    data: {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.level !== undefined ? { level: toPrismaLevel(input.level) } : {}),
      ...(input.order !== undefined ? { order: input.order } : {}),
      ...(input.quizAfterEveryNLessons !== undefined
        ? { quizAfterEveryNLessons: input.quizAfterEveryNLessons }
        : {}),
    },
    include: { lessons: { orderBy: { order: "asc" } } },
  });

  return {
    id: String(updated.id),
    courseId: String(updated.courseId),
    title: updated.title,
    level: mapLevel(updated.level),
    order: updated.order,
    quizAfterEveryNLessons: updated.quizAfterEveryNLessons,
    lessons: updated.lessons.map(serializeLesson),
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
  };
}

export async function deleteCourseModule(
  instructorUserId: number,
  courseId: number,
  moduleId: number,
): Promise<void> {
  await requireOwnedCourse(instructorUserId, courseId);

  const existing = await prisma.courseModule.findFirst({
    where: { id: moduleId, courseId },
  });
  if (!existing) throw new Error("MODULE_NOT_FOUND");

  await prisma.courseModule.delete({ where: { id: moduleId } });
}

function resolveLessonVideoFields(
  coursePricingType: CoursePricingType,
  contentType: LessonContentType,
  videoUrl?: string | null,
  cloudflareVideoUid?: string | null,
) {
  if (contentType !== LessonContentType.VIDEO) {
    return {
      videoProvider: VideoProvider.NONE,
      videoUrl: null,
      cloudflareVideoUid: null,
    };
  }

  // Free courses MUST use YouTube
  if (coursePricingType === CoursePricingType.FREE) {
    const raw = videoUrl?.trim() || "";
    if (!raw) {
      throw new Error("YOUTUBE_URL_REQUIRED");
    }
    const yt = validateAndNormalizeYouTubeUrl(raw);
    if (!yt.valid || !yt.watchUrl) {
      throw new Error("INVALID_YOUTUBE_URL");
    }
    return {
      videoProvider: VideoProvider.YOUTUBE,
      videoUrl: yt.watchUrl,
      cloudflareVideoUid: null,
    };
  }

  // Paid courses MUST use Cloudflare Stream (never store video files in DB/server)
  const uid = cloudflareVideoUid?.trim() || "";
  if (!uid) {
    throw new Error("CLOUDFLARE_UID_REQUIRED");
  }
  return {
    videoProvider: VideoProvider.CLOUDFLARE_STREAM,
    videoUrl: null,
    cloudflareVideoUid: uid,
  };
}

export async function getCourseLessonById(
  instructorUserId: number,
  courseId: number,
  lessonId: number,
) {
  const course = await requireOwnedCourse(instructorUserId, courseId);
  const lesson = await prisma.courseLesson.findFirst({
    where: { id: lessonId, courseId },
  });
  if (!lesson) return null;

  return {
    course: {
      id: String(course.id),
      title: course.title,
      pricingType:
        course.pricingType === CoursePricingType.PAID ? "paid" : "free",
    },
    lesson: serializeLesson(lesson),
  };
}

export async function createCourseLesson(
  instructorUserId: number,
  courseId: number,
  input: CreateLessonInput,
): Promise<CourseLessonDTO> {
  const course = await requireOwnedCourse(instructorUserId, courseId);

  const mod = await prisma.courseModule.findFirst({
    where: { id: input.moduleId, courseId },
  });
  if (!mod) throw new Error("MODULE_NOT_FOUND");

  const contentType = toPrismaContentType(input.contentType);
  const videoFields = resolveLessonVideoFields(
    course.pricingType,
    contentType,
    input.videoUrl,
    input.cloudflareVideoUid,
  );

  const nextOrder =
    input.order ??
    (await prisma.courseLesson.count({ where: { moduleId: input.moduleId } })) +
      1;

  const created = await prisma.courseLesson.create({
    data: {
      moduleId: input.moduleId,
      courseId,
      title: input.title.trim(),
      contentType,
      textContent: input.textContent?.trim() || null,
      videoProvider: videoFields.videoProvider,
      videoUrl: videoFields.videoUrl,
      cloudflareVideoUid: videoFields.cloudflareVideoUid,
      attachmentUrl: input.attachmentUrl?.trim() || null,
      attachmentName: input.attachmentName?.trim() || null,
      durationMinutes: input.durationMinutes ?? null,
      isFreePreview: Boolean(input.isFreePreview),
      levelType:
        input.levelType === "advanced"
          ? LessonLevelType.ADVANCED
          : LessonLevelType.BASIC,
      order: nextOrder,
    },
  });

  return serializeLesson(created);
}

export async function updateCourseLesson(
  instructorUserId: number,
  courseId: number,
  lessonId: number,
  input: UpdateLessonInput,
): Promise<CourseLessonDTO> {
  const course = await requireOwnedCourse(instructorUserId, courseId);

  const existing = await prisma.courseLesson.findFirst({
    where: { id: lessonId, courseId },
  });
  if (!existing) throw new Error("LESSON_NOT_FOUND");

  const nextContentType = input.contentType
    ? toPrismaContentType(input.contentType)
    : existing.contentType;

  const videoFields = resolveLessonVideoFields(
    course.pricingType,
    nextContentType,
    input.videoUrl !== undefined ? input.videoUrl : existing.videoUrl,
    input.cloudflareVideoUid !== undefined
      ? input.cloudflareVideoUid
      : existing.cloudflareVideoUid,
  );

  const updated = await prisma.courseLesson.update({
    where: { id: lessonId },
    data: {
      ...(input.moduleId !== undefined ? { moduleId: input.moduleId } : {}),
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.topic !== undefined
        ? { topic: input.topic?.trim() || null }
        : {}),
      contentType: nextContentType,
      ...(input.textContent !== undefined
        ? { textContent: input.textContent?.trim() || null }
        : {}),
      videoProvider: videoFields.videoProvider,
      videoUrl: videoFields.videoUrl,
      cloudflareVideoUid: videoFields.cloudflareVideoUid,
      ...(input.attachmentUrl !== undefined
        ? { attachmentUrl: input.attachmentUrl?.trim() || null }
        : {}),
      ...(input.attachmentName !== undefined
        ? { attachmentName: input.attachmentName?.trim() || null }
        : {}),
      ...(input.durationMinutes !== undefined
        ? { durationMinutes: input.durationMinutes ?? null }
        : {}),
      ...(input.isFreePreview !== undefined
        ? { isFreePreview: Boolean(input.isFreePreview) }
        : {}),
      ...(input.levelType !== undefined
        ? {
            levelType:
              input.levelType === "advanced"
                ? LessonLevelType.ADVANCED
                : LessonLevelType.BASIC,
          }
        : {}),
      ...(input.order !== undefined ? { order: input.order } : {}),
    },
  });

  return serializeLesson(updated);
}

export async function deleteCourseLesson(
  instructorUserId: number,
  courseId: number,
  lessonId: number,
): Promise<void> {
  await requireOwnedCourse(instructorUserId, courseId);
  const existing = await prisma.courseLesson.findFirst({
    where: { id: lessonId, courseId },
  });
  if (!existing) throw new Error("LESSON_NOT_FOUND");
  await prisma.courseLesson.delete({ where: { id: lessonId } });
}

export async function getAuthorizedLessonPlayback(
  userId: number | null,
  courseId: number,
  lessonId: number,
) {
  const lesson = await prisma.courseLesson.findFirst({
    where: { id: lessonId, courseId },
    include: { course: true },
  });

  if (!lesson || lesson.course.deletedAt) {
    throw new Error("LESSON_NOT_FOUND");
  }

  const course = lesson.course;
  const isOwner = userId !== null && course.instructorId === userId;

  if (!isOwner) {
    if (course.status !== CourseStatus.PUBLISHED) {
      throw new Error("PLAYBACK_FORBIDDEN");
    }

    if (!lesson.isFreePreview) {
      if (userId === null) throw new Error("PLAYBACK_UNAUTHORIZED");

      const enrollment = await prisma.enrollment.findUnique({
        where: {
          courseId_studentId: {
            courseId,
            studentId: userId,
          },
        },
      });

      if (!enrollment || enrollment.status !== EnrollmentStatus.APPROVED) {
        throw new Error("PLAYBACK_FORBIDDEN");
      }

      if (course.pricingType === CoursePricingType.PAID) {
        const now = new Date();
        const freeOfferActive =
          course.isFreeOffer &&
          (!course.freeOfferStartsAt || now >= course.freeOfferStartsAt) &&
          (!course.freeOfferEndsAt || now <= course.freeOfferEndsAt);

        if (!freeOfferActive && !enrollment.paymentVerified) {
          throw new Error("PAYMENT_REQUIRED");
        }
      }
    }
  }

  if (lesson.videoProvider === VideoProvider.YOUTUBE && lesson.videoUrl) {
    const yt = validateAndNormalizeYouTubeUrl(lesson.videoUrl);
    return {
      provider: "youtube" as const,
      embedUrl: yt.embedUrl,
      watchUrl: yt.watchUrl,
      signed: false,
      expiresAt: null,
    };
  }

  if (
    lesson.videoProvider === VideoProvider.CLOUDFLARE_STREAM &&
    lesson.cloudflareVideoUid
  ) {
    const signed = createCloudflareSignedPlayback(lesson.cloudflareVideoUid);
    return {
      provider: "cloudflare_stream" as const,
      uid: lesson.cloudflareVideoUid,
      playbackUrl: signed.playbackUrl,
      signed: signed.signed,
      expiresAt: signed.expiresAt,
      message: signed.message,
    };
  }

  return {
    provider: "none" as const,
    playbackUrl: null,
    signed: false,
    expiresAt: null,
  };
}

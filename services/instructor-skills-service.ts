import { ModuleLevel } from "@/generated/prisma";
import { prisma } from "@/lib/db/prisma";

export type SkillLevel = "beginner" | "intermediate" | "advanced";

export interface SkillDTO {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  level: SkillLevel;
  createdAt: string;
  updatedAt: string;
}

export interface TopicDTO {
  id: string;
  name: string;
  description: string | null;
  skillId: string | null;
  skillName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceModuleDTO {
  id: string;
  courseId: string;
  title: string;
  order: number;
  skillIds: string[];
  topicIds: string[];
}

export interface WorkspaceLessonDTO {
  id: string;
  courseId: string;
  moduleId: string;
  courseTitle: string;
  moduleTitle: string;
  title: string;
  topic: string | null;
  skillIds: string[];
  topicIds: string[];
}

export interface WorkspaceCourseDTO {
  id: string;
  title: string;
  skillIds: string[];
  topicIds: string[];
  modules: WorkspaceModuleDTO[];
  lessons: WorkspaceLessonDTO[];
}

function mapLevelToPrisma(level: SkillLevel): ModuleLevel {
  if (level === "beginner") return ModuleLevel.BEGINNER;
  if (level === "advanced") return ModuleLevel.ADVANCED;
  return ModuleLevel.INTERMEDIATE;
}

function mapLevelFromPrisma(level: ModuleLevel): SkillLevel {
  if (level === ModuleLevel.BEGINNER) return "beginner";
  if (level === ModuleLevel.ADVANCED) return "advanced";
  return "intermediate";
}

async function assertInstructorSkillsOwnership(
  instructorUserId: number,
  skillIds: number[],
): Promise<number[]> {
  const uniqueIds = Array.from(new Set(skillIds));
  if (uniqueIds.length === 0) return [];

  const ownedSkills = await prisma.skill.findMany({
    where: {
      id: { in: uniqueIds },
      instructorId: instructorUserId,
    },
    select: { id: true },
  });

  if (ownedSkills.length !== uniqueIds.length) {
    throw new Error("SKILL_OWNERSHIP_MISMATCH");
  }
  return uniqueIds;
}

async function assertInstructorTopicsOwnership(
  instructorUserId: number,
  topicIds: number[],
): Promise<number[]> {
  const uniqueIds = Array.from(new Set(topicIds));
  if (uniqueIds.length === 0) return [];

  const ownedTopics = await prisma.topic.findMany({
    where: {
      id: { in: uniqueIds },
      instructorId: instructorUserId,
    },
    select: { id: true },
  });

  if (ownedTopics.length !== uniqueIds.length) {
    throw new Error("TOPIC_OWNERSHIP_MISMATCH");
  }
  return uniqueIds;
}

export async function listInstructorSkillsWorkspace(
  instructorUserId: number,
): Promise<{
  skills: SkillDTO[];
  topics: TopicDTO[];
  courses: WorkspaceCourseDTO[];
}> {
  const [skills, topics, courses] = await Promise.all([
    prisma.skill.findMany({
      where: { instructorId: instructorUserId },
      orderBy: [{ createdAt: "asc" }],
    }),
    prisma.topic.findMany({
      where: { instructorId: instructorUserId },
      include: { skill: { select: { name: true } } },
      orderBy: [{ createdAt: "asc" }],
    }),
    prisma.course.findMany({
      where: { instructorId: instructorUserId, deletedAt: null },
      select: {
        id: true,
        title: true,
        courseSkills: { select: { skillId: true } },
        courseTopics: { select: { topicId: true } },
        modules: {
          orderBy: [{ order: "asc" }],
          select: {
            id: true,
            title: true,
            order: true,
            moduleSkills: { select: { skillId: true } },
            moduleTopics: { select: { topicId: true } },
            lessons: {
              orderBy: [{ order: "asc" }],
              select: {
                id: true,
                title: true,
                topic: true,
                lessonSkills: { select: { skillId: true } },
                lessonTopics: { select: { topicId: true } },
              },
            },
          },
        },
      },
      orderBy: [{ updatedAt: "desc" }],
    }),
  ]);

  return {
    skills: skills.map((s) => ({
      id: String(s.id),
      name: s.name,
      description: s.description ?? null,
      category: s.category ?? null,
      level: mapLevelFromPrisma(s.level),
      createdAt: s.createdAt.toISOString(),
      updatedAt: s.updatedAt.toISOString(),
    })),
    topics: topics.map((t) => ({
      id: String(t.id),
      name: t.name,
      description: t.description ?? null,
      skillId: t.skillId ? String(t.skillId) : null,
      skillName: t.skill?.name ?? null,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
    })),
    courses: courses.map((c) => {
      const modules: WorkspaceModuleDTO[] = [];
      const lessons: WorkspaceLessonDTO[] = [];
      for (const mod of c.modules) {
        modules.push({
          id: String(mod.id),
          courseId: String(c.id),
          title: mod.title,
          order: mod.order,
          skillIds: mod.moduleSkills.map((ms) => String(ms.skillId)),
          topicIds: mod.moduleTopics.map((mt) => String(mt.topicId)),
        });
        for (const lesson of mod.lessons) {
          lessons.push({
            id: String(lesson.id),
            courseId: String(c.id),
            moduleId: String(mod.id),
            courseTitle: c.title,
            moduleTitle: mod.title,
            title: lesson.title,
            topic: lesson.topic ?? null,
            skillIds: lesson.lessonSkills.map((ls) => String(ls.skillId)),
            topicIds: lesson.lessonTopics.map((lt) => String(lt.topicId)),
          });
        }
      }
      return {
        id: String(c.id),
        title: c.title,
        skillIds: c.courseSkills.map((cs) => String(cs.skillId)),
        topicIds: c.courseTopics.map((ct) => String(ct.topicId)),
        modules,
        lessons,
      };
    }),
  };
}

export async function createInstructorSkill(
  instructorUserId: number,
  input: {
    name: string;
    description?: string | null;
    category?: string | null;
    level: SkillLevel;
  },
): Promise<SkillDTO> {
  const trimmedName = input.name.trim();
  const duplicate = await prisma.skill.findFirst({
    where: {
      instructorId: instructorUserId,
      name: trimmedName,
    },
    select: { id: true },
  });
  if (duplicate) {
    throw new Error("DUPLICATE_SKILL");
  }

  const created = await prisma.skill.create({
    data: {
      instructorId: instructorUserId,
      name: trimmedName,
      description: input.description?.trim() || null,
      category: input.category?.trim() || null,
      level: mapLevelToPrisma(input.level),
    },
  });

  return {
    id: String(created.id),
    name: created.name,
    description: created.description ?? null,
    category: created.category ?? null,
    level: mapLevelFromPrisma(created.level),
    createdAt: created.createdAt.toISOString(),
    updatedAt: created.updatedAt.toISOString(),
  };
}

export async function updateInstructorSkill(
  instructorUserId: number,
  skillId: number,
  input: {
    name?: string;
    description?: string | null;
    category?: string | null;
    level?: SkillLevel;
  },
): Promise<SkillDTO> {
  const existing = await prisma.skill.findFirst({
    where: { id: skillId, instructorId: instructorUserId },
  });
  if (!existing) {
    throw new Error("SKILL_NOT_FOUND");
  }

  const nextName = input.name !== undefined ? input.name.trim() : existing.name;
  if (nextName !== existing.name) {
    const duplicate = await prisma.skill.findFirst({
      where: {
        instructorId: instructorUserId,
        name: nextName,
        id: { not: skillId },
      },
      select: { id: true },
    });
    if (duplicate) {
      throw new Error("DUPLICATE_SKILL");
    }
  }

  const updated = await prisma.skill.update({
    where: { id: skillId },
    data: {
      name: nextName,
      ...(input.description !== undefined
        ? { description: input.description?.trim() || null }
        : {}),
      ...(input.category !== undefined
        ? { category: input.category?.trim() || null }
        : {}),
      ...(input.level !== undefined
        ? { level: mapLevelToPrisma(input.level) }
        : {}),
    },
  });

  return {
    id: String(updated.id),
    name: updated.name,
    description: updated.description ?? null,
    category: updated.category ?? null,
    level: mapLevelFromPrisma(updated.level),
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
  };
}

export async function deleteInstructorSkill(
  instructorUserId: number,
  skillId: number,
): Promise<void> {
  const existing = await prisma.skill.findFirst({
    where: { id: skillId, instructorId: instructorUserId },
    select: { id: true },
  });
  if (!existing) {
    throw new Error("SKILL_NOT_FOUND");
  }

  await prisma.skill.delete({ where: { id: skillId } });
}

export async function createInstructorTopic(
  instructorUserId: number,
  input: {
    name: string;
    description?: string | null;
    skillId?: number | null;
  },
): Promise<TopicDTO> {
  const trimmedName = input.name.trim();
  const duplicate = await prisma.topic.findFirst({
    where: { instructorId: instructorUserId, name: trimmedName },
    select: { id: true },
  });
  if (duplicate) {
    throw new Error("DUPLICATE_TOPIC");
  }

  let validSkillId: number | null = null;
  if (input.skillId) {
    await assertInstructorSkillsOwnership(instructorUserId, [input.skillId]);
    validSkillId = input.skillId;
  }

  const created = await prisma.topic.create({
    data: {
      instructorId: instructorUserId,
      name: trimmedName,
      description: input.description?.trim() || null,
      skillId: validSkillId,
    },
    include: { skill: { select: { name: true } } },
  });

  return {
    id: String(created.id),
    name: created.name,
    description: created.description ?? null,
    skillId: created.skillId ? String(created.skillId) : null,
    skillName: created.skill?.name ?? null,
    createdAt: created.createdAt.toISOString(),
    updatedAt: created.updatedAt.toISOString(),
  };
}

export async function updateInstructorTopic(
  instructorUserId: number,
  topicId: number,
  input: {
    name?: string;
    description?: string | null;
    skillId?: number | null;
  },
): Promise<TopicDTO> {
  const existing = await prisma.topic.findFirst({
    where: { id: topicId, instructorId: instructorUserId },
  });
  if (!existing) {
    throw new Error("TOPIC_NOT_FOUND");
  }

  const nextName = input.name !== undefined ? input.name.trim() : existing.name;
  if (nextName !== existing.name) {
    const duplicate = await prisma.topic.findFirst({
      where: {
        instructorId: instructorUserId,
        name: nextName,
        id: { not: topicId },
      },
      select: { id: true },
    });
    if (duplicate) {
      throw new Error("DUPLICATE_TOPIC");
    }
  }

  let nextSkillId: number | null | undefined = undefined;
  if (input.skillId !== undefined) {
    if (input.skillId === null) {
      nextSkillId = null;
    } else {
      await assertInstructorSkillsOwnership(instructorUserId, [input.skillId]);
      nextSkillId = input.skillId;
    }
  }

  const updated = await prisma.topic.update({
    where: { id: topicId },
    data: {
      name: nextName,
      ...(input.description !== undefined
        ? { description: input.description?.trim() || null }
        : {}),
      ...(nextSkillId !== undefined ? { skillId: nextSkillId } : {}),
    },
    include: { skill: { select: { name: true } } },
  });

  return {
    id: String(updated.id),
    name: updated.name,
    description: updated.description ?? null,
    skillId: updated.skillId ? String(updated.skillId) : null,
    skillName: updated.skill?.name ?? null,
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
  };
}

export async function deleteInstructorTopic(
  instructorUserId: number,
  topicId: number,
): Promise<void> {
  const existing = await prisma.topic.findFirst({
    where: { id: topicId, instructorId: instructorUserId },
    select: { id: true },
  });
  if (!existing) {
    throw new Error("TOPIC_NOT_FOUND");
  }

  await prisma.topic.delete({ where: { id: topicId } });
}

export async function syncCourseSkills(
  instructorUserId: number,
  courseId: number,
  skillIds: number[],
  topicIds?: number[],
): Promise<{ skillIds: string[]; topicIds: string[] }> {
  const course = await prisma.course.findFirst({
    where: {
      id: courseId,
      instructorId: instructorUserId,
      deletedAt: null,
    },
    select: { id: true },
  });
  if (!course) {
    throw new Error("COURSE_NOT_FOUND");
  }

  const validSkillIds = await assertInstructorSkillsOwnership(
    instructorUserId,
    skillIds,
  );
  const validTopicIds =
    topicIds !== undefined
      ? await assertInstructorTopicsOwnership(instructorUserId, topicIds)
      : null;

  await prisma.$transaction(async (tx) => {
    await tx.courseSkill.deleteMany({ where: { courseId } });
    if (validSkillIds.length > 0) {
      await tx.courseSkill.createMany({
        data: validSkillIds.map((skillId) => ({ courseId, skillId })),
      });
    }
    if (validTopicIds !== null) {
      await tx.courseTopic.deleteMany({ where: { courseId } });
      if (validTopicIds.length > 0) {
        await tx.courseTopic.createMany({
          data: validTopicIds.map((topicId) => ({ courseId, topicId })),
        });
      }
    }
  });

  const savedTopics = await prisma.courseTopic.findMany({
    where: { courseId },
    select: { topicId: true },
  });

  return {
    skillIds: validSkillIds.map(String),
    topicIds: savedTopics.map((t) => String(t.topicId)),
  };
}

export async function syncModuleSkillsAndTopics(
  instructorUserId: number,
  moduleId: number,
  input: { skillIds?: number[]; topicIds?: number[] },
): Promise<{ moduleId: string; skillIds: string[]; topicIds: string[] }> {
  const mod = await prisma.courseModule.findFirst({
    where: {
      id: moduleId,
      course: {
        instructorId: instructorUserId,
        deletedAt: null,
      },
    },
    select: { id: true },
  });
  if (!mod) {
    throw new Error("MODULE_NOT_FOUND");
  }

  const validSkillIds =
    input.skillIds !== undefined
      ? await assertInstructorSkillsOwnership(instructorUserId, input.skillIds)
      : null;
  const validTopicIds =
    input.topicIds !== undefined
      ? await assertInstructorTopicsOwnership(instructorUserId, input.topicIds)
      : null;

  await prisma.$transaction(async (tx) => {
    if (validSkillIds !== null) {
      await tx.moduleSkill.deleteMany({ where: { moduleId } });
      if (validSkillIds.length > 0) {
        await tx.moduleSkill.createMany({
          data: validSkillIds.map((skillId) => ({ moduleId, skillId })),
        });
      }
    }
    if (validTopicIds !== null) {
      await tx.moduleTopic.deleteMany({ where: { moduleId } });
      if (validTopicIds.length > 0) {
        await tx.moduleTopic.createMany({
          data: validTopicIds.map((topicId) => ({ moduleId, topicId })),
        });
      }
    }
  });

  const [savedSkills, savedTopics] = await Promise.all([
    prisma.moduleSkill.findMany({ where: { moduleId }, select: { skillId: true } }),
    prisma.moduleTopic.findMany({ where: { moduleId }, select: { topicId: true } }),
  ]);

  return {
    moduleId: String(moduleId),
    skillIds: savedSkills.map((s) => String(s.skillId)),
    topicIds: savedTopics.map((t) => String(t.topicId)),
  };
}

export async function updateLessonTopicAndSkills(
  instructorUserId: number,
  lessonId: number,
  input: { topic?: string | null; skillIds?: number[]; topicIds?: number[] },
): Promise<{
  lessonId: string;
  topic: string | null;
  skillIds: string[];
  topicIds: string[];
}> {
  const lesson = await prisma.courseLesson.findFirst({
    where: {
      id: lessonId,
      course: {
        instructorId: instructorUserId,
        deletedAt: null,
      },
    },
    select: { id: true, topic: true },
  });
  if (!lesson) {
    throw new Error("LESSON_NOT_FOUND");
  }

  const validSkillIds =
    input.skillIds !== undefined
      ? await assertInstructorSkillsOwnership(instructorUserId, input.skillIds)
      : null;
  const validTopicIds =
    input.topicIds !== undefined
      ? await assertInstructorTopicsOwnership(instructorUserId, input.topicIds)
      : null;

  const nextTopic =
    input.topic !== undefined ? input.topic?.trim() || null : lesson.topic;

  await prisma.$transaction(async (tx) => {
    if (input.topic !== undefined) {
      await tx.courseLesson.update({
        where: { id: lessonId },
        data: { topic: nextTopic },
      });
    }
    if (validSkillIds !== null) {
      await tx.lessonSkill.deleteMany({ where: { lessonId } });
      if (validSkillIds.length > 0) {
        await tx.lessonSkill.createMany({
          data: validSkillIds.map((skillId) => ({ lessonId, skillId })),
        });
      }
    }
    if (validTopicIds !== null) {
      await tx.lessonTopic.deleteMany({ where: { lessonId } });
      if (validTopicIds.length > 0) {
        await tx.lessonTopic.createMany({
          data: validTopicIds.map((topicId) => ({ lessonId, topicId })),
        });
      }
    }
  });

  const [savedSkills, savedTopics] = await Promise.all([
    prisma.lessonSkill.findMany({ where: { lessonId }, select: { skillId: true } }),
    prisma.lessonTopic.findMany({ where: { lessonId }, select: { topicId: true } }),
  ]);

  return {
    lessonId: String(lessonId),
    topic: nextTopic,
    skillIds: savedSkills.map((l) => String(l.skillId)),
    topicIds: savedTopics.map((t) => String(t.topicId)),
  };
}

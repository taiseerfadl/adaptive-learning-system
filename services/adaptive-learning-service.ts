import { prisma } from "@/lib/db/prisma";

export type AdaptiveLevel = "beginner" | "intermediate" | "advanced";

export interface AdaptiveSkillAssessment {
  skillId: string;
  skillName: string;
  category: string | null;
  level: AdaptiveLevel;
  courseId: string;
  courseTitle: string;
  averageScorePercent: number | null;
  attemptsCount: number;
  failedAttemptsCount: number;
  completedLessonsCount: number;
  totalLinkedLessonsCount: number;
  status: "mastered" | "needs_improvement" | "in_progress";
}

export interface AdaptiveTopicAssessment {
  topicId: string;
  topicName: string;
  skillId: string | null;
  skillName: string | null;
  courseId: string;
  courseTitle: string;
  averageScorePercent: number | null;
  completedLessonsCount: number;
  totalLinkedLessonsCount: number;
  status: "mastered" | "needs_improvement" | "in_progress";
}

export interface AdaptiveLessonRecommendation {
  lessonId: string;
  lessonTitle: string;
  courseId: string;
  courseTitle: string;
  moduleId: string;
  moduleTitle: string;
  levelType: string;
  durationMinutes: number | null;
  matchedSkills: Array<{ id: string; name: string }>;
  matchedTopics: Array<{ id: string; name: string }>;
  priorityScore: number;
  reasonAr: string;
  reasonEn: string;
}

export interface AdaptiveProfileResult {
  studentId: number;
  estimatedLevel: AdaptiveLevel;
  overallAverageScore: number | null;
  totalAttempts: number;
  masteredSkills: AdaptiveSkillAssessment[];
  weakSkills: AdaptiveSkillAssessment[];
  weakTopics: AdaptiveTopicAssessment[];
  recommendations: AdaptiveLessonRecommendation[];
}

function mapPrismaLevel(level: string): AdaptiveLevel {
  const upper = level.toUpperCase();
  if (upper === "BEGINNER" || upper === "BASIC") return "beginner";
  if (upper === "ADVANCED") return "advanced";
  return "intermediate";
}

function levelMatchesStudent(
  lessonLevelType: string,
  studentLevel: AdaptiveLevel,
): boolean {
  const upper = lessonLevelType.toUpperCase();
  if (studentLevel === "beginner") {
    return upper === "BASIC" || upper === "BEGINNER";
  }
  if (studentLevel === "intermediate") {
    return upper === "BASIC" || upper === "INTERMEDIATE";
  }
  return true;
}

function inferInitialLevel(academicLevel: string | null | undefined): AdaptiveLevel {
  const text = (academicLevel ?? "").toLowerCase();
  if (text.includes("adv") || text.includes("متقدم")) return "advanced";
  if (text.includes("inter") || text.includes("متوسط")) return "intermediate";
  return "beginner";
}

export async function analyzeStudentAdaptiveProfile(
  studentId: number,
  options?: { courseId?: number; instructorScopeId?: number },
): Promise<AdaptiveProfileResult> {
  const student = await prisma.student.findUnique({
    where: { userId: studentId },
    select: { userId: true, academicLevel: true },
  });

  if (!student) {
    throw new Error("STUDENT_NOT_FOUND");
  }

  const enrollments = await prisma.enrollment.findMany({
    where: {
      studentId,
      status: "APPROVED",
      ...(options?.courseId ? { courseId: options.courseId } : {}),
      course: {
        deletedAt: null,
        ...(options?.instructorScopeId
          ? { instructorId: options.instructorScopeId }
          : {}),
      },
    },
    include: {
      attempts: {
        orderBy: [{ attemptedAt: "desc" }],
      },
      lessonProgress: true,
      course: {
        select: {
          id: true,
          title: true,
          courseSkills: {
            include: { skill: true },
          },
          courseTopics: {
            include: { topic: { include: { skill: { select: { name: true } } } } },
          },
          modules: {
            orderBy: [{ order: "asc" }],
            select: {
              id: true,
              title: true,
              order: true,
              moduleSkills: { include: { skill: true } },
              moduleTopics: {
                include: {
                  topic: { include: { skill: { select: { name: true } } } },
                },
              },
              lessons: {
                orderBy: [{ order: "asc" }],
                select: {
                  id: true,
                  title: true,
                  levelType: true,
                  durationMinutes: true,
                  lessonSkills: { include: { skill: true } },
                  lessonTopics: {
                    include: {
                      topic: { include: { skill: { select: { name: true } } } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  const allAttempts = enrollments.flatMap((e) => e.attempts);
  const scorePercents = allAttempts
    .map((a) => {
      const max = Number(a.maxScore);
      const score = Number(a.score);
      return max > 0 ? Math.round((score / max) * 100) : null;
    })
    .filter((v): v is number => v !== null);

  const overallAverageScore =
    scorePercents.length > 0
      ? Math.round(
          scorePercents.reduce((sum, v) => sum + v, 0) / scorePercents.length,
        )
      : null;

  const estimatedLevel: AdaptiveLevel =
    overallAverageScore === null
      ? inferInitialLevel(student.academicLevel)
      : overallAverageScore >= 80
        ? "advanced"
        : overallAverageScore >= 55
          ? "intermediate"
          : "beginner";

  const masteredSkills: AdaptiveSkillAssessment[] = [];
  const weakSkills: AdaptiveSkillAssessment[] = [];
  const weakTopics: AdaptiveTopicAssessment[] = [];
  const recommendationsMap = new Map<string, AdaptiveLessonRecommendation>();

  for (const enrollment of enrollments) {
    const course = enrollment.course;
    const progressByLesson = new Map<number, boolean>();
    for (const p of enrollment.lessonProgress) {
      progressByLesson.set(p.lessonId, p.completed);
    }

    const courseAttemptPercents = enrollment.attempts
      .map((a) => {
        const max = Number(a.maxScore);
        const score = Number(a.score);
        return max > 0 ? (score / max) * 100 : null;
      })
      .filter((v): v is number => v !== null);

    const courseAvgScore =
      courseAttemptPercents.length > 0
        ? Math.round(
            courseAttemptPercents.reduce((sum, v) => sum + v, 0) /
              courseAttemptPercents.length,
          )
        : null;
    const failedAttemptsCount = enrollment.attempts.filter((a) => !a.passed).length;

    const skillLessonMap = new Map<
      number,
      {
        skill: {
          id: number;
          name: string;
          category: string | null;
          level: string;
        };
        lessons: Array<{
          lessonId: number;
          lessonTitle: string;
          moduleId: number;
          moduleTitle: string;
          levelType: string;
          durationMinutes: number | null;
          completed: boolean;
        }>;
      }
    >();

    const topicLessonMap = new Map<
      number,
      {
        topic: {
          id: number;
          name: string;
          skillId: number | null;
          skillName: string | null;
        };
        lessons: Array<{
          lessonId: number;
          lessonTitle: string;
          moduleId: number;
          moduleTitle: string;
          levelType: string;
          durationMinutes: number | null;
          completed: boolean;
        }>;
      }
    >();

    for (const cs of course.courseSkills) {
      if (!skillLessonMap.has(cs.skill.id)) {
        skillLessonMap.set(cs.skill.id, { skill: cs.skill, lessons: [] });
      }
    }
    for (const ct of course.courseTopics) {
      if (!topicLessonMap.has(ct.topic.id)) {
        topicLessonMap.set(ct.topic.id, {
          topic: {
            id: ct.topic.id,
            name: ct.topic.name,
            skillId: ct.topic.skillId ?? null,
            skillName: ct.topic.skill?.name ?? null,
          },
          lessons: [],
        });
      }
    }

    for (const mod of course.modules) {
      for (const lesson of mod.lessons) {
        const completed = progressByLesson.get(lesson.id) ?? false;
        const lessonEntry = {
          lessonId: lesson.id,
          lessonTitle: lesson.title,
          moduleId: mod.id,
          moduleTitle: mod.title,
          levelType: lesson.levelType,
          durationMinutes: lesson.durationMinutes ?? null,
          completed,
        };

        const effectiveSkills = new Map<
          number,
          { id: number; name: string; category: string | null; level: string }
        >();
        for (const ls of lesson.lessonSkills) {
          effectiveSkills.set(ls.skill.id, ls.skill);
        }
        for (const ms of mod.moduleSkills) {
          if (!effectiveSkills.has(ms.skill.id)) {
            effectiveSkills.set(ms.skill.id, ms.skill);
          }
        }
        if (effectiveSkills.size === 0) {
          for (const cs of course.courseSkills) {
            effectiveSkills.set(cs.skill.id, cs.skill);
          }
        }

        for (const skill of effectiveSkills.values()) {
          const bucket = skillLessonMap.get(skill.id) ?? { skill, lessons: [] };
          bucket.lessons.push(lessonEntry);
          skillLessonMap.set(skill.id, bucket);
        }

        const effectiveTopics = new Map<
          number,
          {
            id: number;
            name: string;
            skillId: number | null;
            skillName: string | null;
          }
        >();
        for (const lt of lesson.lessonTopics) {
          effectiveTopics.set(lt.topic.id, {
            id: lt.topic.id,
            name: lt.topic.name,
            skillId: lt.topic.skillId ?? null,
            skillName: lt.topic.skill?.name ?? null,
          });
        }
        for (const mt of mod.moduleTopics) {
          if (!effectiveTopics.has(mt.topic.id)) {
            effectiveTopics.set(mt.topic.id, {
              id: mt.topic.id,
              name: mt.topic.name,
              skillId: mt.topic.skillId ?? null,
              skillName: mt.topic.skill?.name ?? null,
            });
          }
        }

        for (const topic of effectiveTopics.values()) {
          const bucket = topicLessonMap.get(topic.id) ?? { topic, lessons: [] };
          bucket.lessons.push(lessonEntry);
          topicLessonMap.set(topic.id, bucket);
        }
      }
    }

    const weakSkillIdsInCourse = new Set<number>();

    for (const { skill, lessons } of skillLessonMap.values()) {
      const completedCount = lessons.filter((l) => l.completed).length;
      const totalCount = lessons.length;
      const completionRatio = totalCount > 0 ? completedCount / totalCount : 0;

      let status: AdaptiveSkillAssessment["status"] = "in_progress";
      if (
        courseAvgScore !== null &&
        courseAvgScore >= 75 &&
        failedAttemptsCount === 0 &&
        (totalCount === 0 || completionRatio >= 0.7)
      ) {
        status = "mastered";
      } else if (
        failedAttemptsCount > 0 ||
        (courseAvgScore !== null && courseAvgScore < 65) ||
        (courseAvgScore !== null && courseAvgScore < 75 && completionRatio < 1)
      ) {
        status = "needs_improvement";
      }

      const item: AdaptiveSkillAssessment = {
        skillId: String(skill.id),
        skillName: skill.name,
        category: skill.category ?? null,
        level: mapPrismaLevel(skill.level),
        courseId: String(course.id),
        courseTitle: course.title,
        averageScorePercent: courseAvgScore,
        attemptsCount: enrollment.attempts.length,
        failedAttemptsCount,
        completedLessonsCount: completedCount,
        totalLinkedLessonsCount: totalCount,
        status,
      };

      if (status === "mastered") {
        masteredSkills.push(item);
      } else if (status === "needs_improvement") {
        weakSkills.push(item);
        weakSkillIdsInCourse.add(skill.id);

        const uncompletedLessons = lessons.filter((l) => !l.completed);
        const levelFiltered = uncompletedLessons.filter((l) =>
          levelMatchesStudent(l.levelType, estimatedLevel),
        );
        const candidateLessons =
          levelFiltered.length > 0 ? levelFiltered : uncompletedLessons;

        for (const cand of candidateLessons) {
          const key = String(cand.lessonId);
          const priority =
            (courseAvgScore !== null ? 100 - courseAvgScore : 30) +
            failedAttemptsCount * 15;
          const existing = recommendationsMap.get(key);
          if (existing) {
            if (!existing.matchedSkills.some((s) => s.id === String(skill.id))) {
              existing.matchedSkills.push({
                id: String(skill.id),
                name: skill.name,
              });
            }
            existing.priorityScore = Math.max(existing.priorityScore, priority);
          } else {
            recommendationsMap.set(key, {
              lessonId: key,
              lessonTitle: cand.lessonTitle,
              courseId: String(course.id),
              courseTitle: course.title,
              moduleId: String(cand.moduleId),
              moduleTitle: cand.moduleTitle,
              levelType: cand.levelType,
              durationMinutes: cand.durationMinutes,
              matchedSkills: [{ id: String(skill.id), name: skill.name }],
              matchedTopics: [],
              priorityScore: priority,
              reasonAr:
                courseAvgScore !== null
                  ? `مقترح لتقوية مهارة «${skill.name}» بناءً على نتيجة التقييم (${courseAvgScore}%).`
                  : `مقترح لبناء مهارة «${skill.name}» في هذا المساق.`,
              reasonEn:
                courseAvgScore !== null
                  ? `Recommended to strengthen "${skill.name}" based on assessment score (${courseAvgScore}%).`
                  : `Recommended to build "${skill.name}" in this course.`,
            });
          }
        }
      }
    }

    for (const { topic, lessons } of topicLessonMap.values()) {
      const completedCount = lessons.filter((l) => l.completed).length;
      const totalCount = lessons.length;
      const completionRatio = totalCount > 0 ? completedCount / totalCount : 0;

      const linkedSkillWeak =
        topic.skillId !== null && weakSkillIdsInCourse.has(topic.skillId);

      let status: AdaptiveTopicAssessment["status"] = "in_progress";
      if (
        !linkedSkillWeak &&
        courseAvgScore !== null &&
        courseAvgScore >= 75 &&
        failedAttemptsCount === 0 &&
        (totalCount === 0 || completionRatio >= 0.7)
      ) {
        status = "mastered";
      } else if (
        linkedSkillWeak ||
        failedAttemptsCount > 0 ||
        (courseAvgScore !== null && courseAvgScore < 65)
      ) {
        status = "needs_improvement";
      }

      if (status === "needs_improvement") {
        weakTopics.push({
          topicId: String(topic.id),
          topicName: topic.name,
          skillId: topic.skillId ? String(topic.skillId) : null,
          skillName: topic.skillName,
          courseId: String(course.id),
          courseTitle: course.title,
          averageScorePercent: courseAvgScore,
          completedLessonsCount: completedCount,
          totalLinkedLessonsCount: totalCount,
          status,
        });

        const uncompletedLessons = lessons.filter((l) => !l.completed);
        for (const cand of uncompletedLessons) {
          const key = String(cand.lessonId);
          const existing = recommendationsMap.get(key);
          if (existing) {
            if (!existing.matchedTopics.some((t) => t.id === String(topic.id))) {
              existing.matchedTopics.push({
                id: String(topic.id),
                name: topic.name,
              });
            }
          }
        }
      }
    }
  }

  const recommendations = Array.from(recommendationsMap.values()).sort(
    (a, b) => b.priorityScore - a.priorityScore,
  );

  return {
    studentId,
    estimatedLevel,
    overallAverageScore,
    totalAttempts: allAttempts.length,
    masteredSkills,
    weakSkills,
    weakTopics,
    recommendations,
  };
}

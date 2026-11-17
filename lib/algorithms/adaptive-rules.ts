export type AdaptiveAction =
  | "BASIC_EXPLANATION"
  | "PRACTICE_AND_EXAMPLES"
  | "ADVANCED_CHALLENGES";

export interface AdaptiveThresholds {
  lowThreshold: number;  // Default 0.40 (< 40%)
  highThreshold: number; // Default 0.80 (>= 80%)
  examPassingScore: number; // Default 0.70 (70% passing on final test)
}

export const DEFAULT_ADAPTIVE_THRESHOLDS: AdaptiveThresholds = {
  lowThreshold: 0.40,
  highThreshold: 0.80,
  examPassingScore: 0.70,
};

export interface ConceptDecision {
  conceptId: number | string;
  conceptName?: string;
  masteryProbability: number;
  action: AdaptiveAction;
  descriptionArabic: string;
  recommendedAction: string;
}

export interface LevelAccessDecision {
  levelNumber: number;
  isUnlocked: boolean;
  reason: string;
}

export interface LevelCompletionDecision {
  passed: boolean;
  canUnlockNextLevel: boolean;
  examScore: number;
  averageMastery: number;
  weakConcepts: Array<{
    conceptId: number | string;
    conceptName?: string;
    mastery: number;
    recommendedAction: AdaptiveAction;
  }>;
  status: "PASSED" | "NEEDS_REVISION" | "MODERATE_REVIEW";
  summaryArabic: string;
}

/**
 * Determines educational action for a single concept based on BKT mastery probability.
 */
export function evaluateConceptMastery(
  mastery: number,
  conceptId: number | string,
  conceptName?: string,
  thresholds: AdaptiveThresholds = DEFAULT_ADAPTIVE_THRESHOLDS,
): ConceptDecision {
  const clamped = Math.min(Math.max(mastery, 0), 1);

  if (clamped < thresholds.lowThreshold) {
    return {
      conceptId,
      conceptName,
      masteryProbability: clamped,
      action: "BASIC_EXPLANATION",
      descriptionArabic: "إتقان منخفض (أقل من 40%): يحتاج الطالب إلى مراجعة الأساسيات وشرح مبسط تدريجي.",
      recommendedAction: "تقديم شرح مبسط جداً مع أمثلة مرئية توضيحية وتجنب التعقيد.",
    };
  }

  if (clamped < thresholds.highThreshold) {
    return {
      conceptId,
      conceptName,
      masteryProbability: clamped,
      action: "PRACTICE_AND_EXAMPLES",
      descriptionArabic: "إتقان متوسط (من 40% إلى 79%): يحتاج الطالب إلى أمثلة عملية إضافية وتمارين تطبيقية.",
      recommendedAction: "تقديم تمارين عملية متنوعة وأمثلة تفاعلية مع شرح الأخطاء الشائعة.",
    };
  }

  return {
    conceptId,
    conceptName,
    masteryProbability: clamped,
    action: "ADVANCED_CHALLENGES",
    descriptionArabic: "إتقان مرتفع (80% فأكثر): استوفى الطالب مستوى الإتقان المطلوب للمفهوم.",
    recommendedAction: "تقديم تحديات برمجية متقدمة وتطبيقات معقدة لتعميق الفهم.",
  };
}

/**
 * Placement Test evaluation:
 * Maps student mastery across ordered course levels.
 * A level is unlocked if the student has mastered the prerequisite concepts of all previous levels (>= 0.80 or high competence).
 * The initial level assigned is the earliest level where prerequisite mastery is NOT yet fulfilled.
 */
export function determinePlacementLevel(
  levelConceptsMap: Array<{
    levelNumber: number;
    levelId: number;
    conceptIds: Array<number | string>;
  }>,
  masteryMap: Map<number | string, number>,
  thresholds: AdaptiveThresholds = DEFAULT_ADAPTIVE_THRESHOLDS,
): {
  recommendedLevelNumber: number;
  recommendedLevelId: number;
  unlockedLevelIds: number[];
  details: Array<{
    levelNumber: number;
    levelId: number;
    averageMastery: number;
    isMastered: boolean;
  }>;
} {
  const sortedLevels = [...levelConceptsMap].sort((a, b) => a.levelNumber - b.levelNumber);
  const unlockedLevelIds: number[] = [];
  const details = [];

  let assignedLevel = sortedLevels[0];
  let foundStartingPoint = false;

  for (const level of sortedLevels) {
    const concepts = level.conceptIds;
    let totalMastery = 0;

    for (const cId of concepts) {
      totalMastery += masteryMap.get(cId) ?? 0;
    }

    const avgMastery = concepts.length > 0 ? totalMastery / concepts.length : 0;
    const isMastered = avgMastery >= thresholds.highThreshold;

    details.push({
      levelNumber: level.levelNumber,
      levelId: level.levelId,
      averageMastery: Number(avgMastery.toFixed(4)),
      isMastered,
    });

    if (isMastered && !foundStartingPoint) {
      // Level already mastered, unlock it and consider next
      unlockedLevelIds.push(level.levelId);
    } else if (!foundStartingPoint) {
      // This is the level student should study
      unlockedLevelIds.push(level.levelId);
      assignedLevel = level;
      foundStartingPoint = true;
    }
  }

  // Ensure at least level 1 is unlocked
  if (unlockedLevelIds.length === 0 && sortedLevels.length > 0) {
    unlockedLevelIds.push(sortedLevels[0].levelId);
    assignedLevel = sortedLevels[0];
  }

  return {
    recommendedLevelNumber: assignedLevel.levelNumber,
    recommendedLevelId: assignedLevel.levelId,
    unlockedLevelIds: Array.from(new Set(unlockedLevelIds)),
    details,
  };
}

/**
 * Level Completion Evaluation:
 * Evaluates whether a student can pass a level and unlock the next one.
 * Requires:
 * 1. Exam score >= examPassingScore (e.g. 70%)
 * 2. Average mastery across level concepts >= highThreshold (80%)
 */
export function evaluateLevelCompletion(
  examScore: number, // 0.0 - 1.0
  conceptMasteryList: Array<{ conceptId: number | string; conceptName?: string; mastery: number }>,
  thresholds: AdaptiveThresholds = DEFAULT_ADAPTIVE_THRESHOLDS,
): LevelCompletionDecision {
  const avgMastery =
    conceptMasteryList.length > 0
      ? conceptMasteryList.reduce((acc, c) => acc + c.mastery, 0) / conceptMasteryList.length
      : 0;

  const weakConcepts = conceptMasteryList
    .filter((c) => c.mastery < thresholds.highThreshold)
    .map((c) => ({
      conceptId: c.conceptId,
      conceptName: c.conceptName,
      mastery: Number(c.mastery.toFixed(4)),
      recommendedAction: evaluateConceptMastery(c.mastery, c.conceptId, c.conceptName, thresholds).action,
    }));

  const passedExam = examScore >= thresholds.examPassingScore;
  const highMastery = avgMastery >= thresholds.highThreshold;
  const canUnlockNext = passedExam && highMastery;

  if (canUnlockNext) {
    return {
      passed: true,
      canUnlockNextLevel: true,
      examScore,
      averageMastery: Number(avgMastery.toFixed(4)),
      weakConcepts,
      status: "PASSED",
      summaryArabic: "اجتياز ناجح: حقق الطالب شرط النجاح في الاختبار ومستوى الإتقان المطلوب (80% فأكثر). تم فتح المستوى التالي تلقائيًا.",
    };
  }

  if (avgMastery < thresholds.lowThreshold || examScore < 0.50) {
    return {
      passed: false,
      canUnlockNextLevel: false,
      examScore,
      averageMastery: Number(avgMastery.toFixed(4)),
      weakConcepts,
      status: "NEEDS_REVISION",
      summaryArabic: "إتقان أقل من المطلوب: يتعذر فتح المستوى التالي حاليًا. تم تحديد المفاهيم الضعيفة ومتاح مراجعتها مع المساعد الذكي قبل إعادة الاختبار.",
    };
  }

  return {
    passed: false,
    canUnlockNextLevel: false,
    examScore,
    averageMastery: Number(avgMastery.toFixed(4)),
    weakConcepts,
    status: "MODERATE_REVIEW",
    summaryArabic: "مستوى متوسط: بحاجة لتمارين إضافية ورفع إتقان المفاهيم المتبقية قبل اجتياز المستوى وفتح المستوى التالي.",
  };
}

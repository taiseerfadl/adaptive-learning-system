import { BKTConceptState } from "./bkt";
import {
  AdaptiveAction,
  AdaptiveThresholds,
  DEFAULT_ADAPTIVE_THRESHOLDS,
  evaluateConceptMastery,
} from "./adaptive-rules";

export interface ConceptMasterySummary {
  conceptId: number | string;
  conceptName: string;
  masteryPercentage: number; // 0 - 100
  masteryProbability: number; // 0.0 - 1.0
  action: AdaptiveAction;
  statusArabic: string;
  isMastered: boolean;
  historyLength: number;
}

export interface StudentMasteryOverview {
  overallMasteryPercentage: number;
  totalConcepts: number;
  masteredConceptsCount: number;
  weakConceptsCount: number;
  concepts: ConceptMasterySummary[];
  weakestConcepts: ConceptMasterySummary[];
  strongestConcepts: ConceptMasterySummary[];
}

export function analyzeStudentMastery(
  states: Array<{
    conceptId: number | string;
    conceptName: string;
    bktState: BKTConceptState | null;
  }>,
  thresholds: AdaptiveThresholds = DEFAULT_ADAPTIVE_THRESHOLDS,
): StudentMasteryOverview {
  const summaries: ConceptMasterySummary[] = states.map(({ conceptId, conceptName, bktState }) => {
    const mastery = bktState ? bktState.currentMastery : thresholds.lowThreshold / 2;
    const decision = evaluateConceptMastery(mastery, conceptId, conceptName, thresholds);
    const percentage = Math.round(mastery * 100);

    let statusArabic = "بحاجة لمراجعة";
    if (mastery >= thresholds.highThreshold) {
      statusArabic = "متقن";
    } else if (mastery >= thresholds.lowThreshold) {
      statusArabic = "متوسط";
    }

    return {
      conceptId,
      conceptName,
      masteryProbability: Number(mastery.toFixed(4)),
      masteryPercentage: percentage,
      action: decision.action,
      statusArabic,
      isMastered: mastery >= thresholds.highThreshold,
      historyLength: bktState?.history?.length ?? 0,
    };
  });

  const total = summaries.length;
  const overallAvg =
    total > 0
      ? Math.round(summaries.reduce((sum, s) => sum + s.masteryPercentage, 0) / total)
      : 0;

  const mastered = summaries.filter((s) => s.isMastered);
  const weak = summaries.filter((s) => s.masteryProbability < thresholds.lowThreshold);

  const sorted = [...summaries].sort(
    (a, b) => a.masteryProbability - b.masteryProbability,
  );

  return {
    overallMasteryPercentage: overallAvg,
    totalConcepts: total,
    masteredConceptsCount: mastered.length,
    weakConceptsCount: weak.length,
    concepts: summaries,
    weakestConcepts: sorted.slice(0, 3),
    strongestConcepts: [...sorted].reverse().slice(0, 3),
  };
}

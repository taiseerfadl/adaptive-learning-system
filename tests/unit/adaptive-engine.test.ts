import { updateBKTState, evaluateResponseSequence } from "@/lib/algorithms/bkt";
import {
  evaluateConceptMastery,
  evaluateLevelCompletion,
} from "@/lib/algorithms/adaptive-rules";
import { runKMeans } from "@/lib/algorithms/k-means";

describe("Adaptive Learning Engine (BKT, Rule-Based, K-Means)", () => {
  test("1. BKT mastery increases on correct answers and decreases on incorrect answers", () => {
    const { newState: s1 } = updateBKTState(null, 1, true);
    expect(s1.currentMastery).toBeGreaterThan(0.15);

    const { newState: s2 } = updateBKTState(s1, 1, true);
    expect(s2.currentMastery).toBeGreaterThan(s1.currentMastery);

    const { newState: s3 } = updateBKTState(s2, 1, false);
    expect(s3.currentMastery).toBeLessThan(s2.currentMastery);
  });

  test("2. BKT sequence reaches mastery >= 0.80 after consistent correct responses", () => {
    const seq = evaluateResponseSequence([true, true, true, true, true]);
    expect(seq.currentMastery).toBeGreaterThanOrEqual(0.8);
  });

  test("3. Rule-Based handles < 40%, 40%-79%, and >= 80% thresholds", () => {
    const low = evaluateConceptMastery(0.25, 1, "المتغيرات");
    expect(low.action).toBe("BASIC_EXPLANATION");

    const mid = evaluateConceptMastery(0.60, 2, "الحلقات");
    expect(mid.action).toBe("PRACTICE_AND_EXAMPLES");

    const high = evaluateConceptMastery(0.90, 3, "الدوال");
    expect(high.action).toBe("ADVANCED_CHALLENGES");
  });

  test("4. Rule-Based distinguishes exam score vs BKT mastery on level completion", () => {
    const resFailMastery = evaluateLevelCompletion(0.85, [
      { conceptId: 1, conceptName: "Skill A", mastery: 0.55 },
    ]);
    expect(resFailMastery.canUnlockNextLevel).toBe(false);

    const resPassAll = evaluateLevelCompletion(0.85, [
      { conceptId: 1, conceptName: "Skill A", mastery: 0.88 },
    ]);
    expect(resPassAll.canUnlockNextLevel).toBe(true);
    expect(resPassAll.status).toBe("PASSED");
  });

  test("5. K-Means clusters struggling, steady, and fast learners accurately", () => {
    const result = runKMeans(
      [
        { studentId: 1, averageMastery: 0.2, averageAssessmentScore: 0.3, totalAttempts: 12, completionRate: 0.2 },
        { studentId: 2, averageMastery: 0.6, averageAssessmentScore: 0.65, totalAttempts: 5, completionRate: 0.6 },
        { studentId: 3, averageMastery: 0.92, averageAssessmentScore: 0.95, totalAttempts: 2, completionRate: 0.95 },
        { studentId: 4, averageMastery: 0.25, averageAssessmentScore: 0.35, totalAttempts: 10, completionRate: 0.3 },
      ],
      3,
    );

    expect(result.studentClusterMap.get(1)?.id).toBe(0); // Struggling
    expect(result.studentClusterMap.get(3)?.id).toBe(2); // Fast/Advanced
  });
});

import {
  computePosterior,
  computeNextPrior,
  updateBKTState,
  evaluateResponseSequence,
  DEFAULT_BKT_PARAMS,
} from "../../lib/algorithms/bkt";
import {
  evaluateConceptMastery,
  determinePlacementLevel,
  evaluateLevelCompletion,
} from "../../lib/algorithms/adaptive-rules";
import { runKMeans, StudentFeatureVector } from "../../lib/algorithms/k-means";

describe("Bayesian Knowledge Tracing (BKT) Algorithm", () => {
  it("should increase probability of knowledge after a correct answer", () => {
    const prior = 0.2;
    const posterior = computePosterior(prior, true, DEFAULT_BKT_PARAMS);
    const nextPrior = computeNextPrior(posterior, DEFAULT_BKT_PARAMS);

    expect(posterior).toBeGreaterThan(prior);
    expect(nextPrior).toBeGreaterThan(posterior);
  });

  it("should decrease probability of knowledge after an incorrect answer", () => {
    const prior = 0.5;
    const posterior = computePosterior(prior, false, DEFAULT_BKT_PARAMS);
    const nextPrior = computeNextPrior(posterior, DEFAULT_BKT_PARAMS);

    expect(posterior).toBeLessThan(prior);
  });

  it("should maintain separation between prior, posterior, and nextPrior in state history", () => {
    const conceptId = 101;
    const step1 = updateBKTState(null, conceptId, true);

    expect(step1.result.priorProbability).toBe(DEFAULT_BKT_PARAMS.pL0);
    expect(step1.result.posteriorProbability).toBeGreaterThan(step1.result.priorProbability);
    expect(step1.newState.currentMastery).toBe(step1.result.newMasteryProbability);
    expect(step1.newState.history.length).toBe(1);

    const step2 = updateBKTState(step1.newState, conceptId, false);
    expect(step2.result.priorProbability).toBe(step1.newState.currentMastery);
    expect(step2.result.posteriorProbability).toBeLessThan(step2.result.priorProbability);
    expect(step2.newState.history.length).toBe(2);
  });

  it("should not declare 100% mastery from a single correct answer", () => {
    const res = updateBKTState(null, 1, true);
    expect(res.newState.currentMastery).toBeLessThan(0.80);
  });

  it("should progressively reach mastery over multiple correct answers", () => {
    const seq = evaluateResponseSequence([true, true, true, true, true]);
    expect(seq.currentMastery).toBeGreaterThanOrEqual(0.80);
  });
});

describe("Rule-Based Adaptive Engine", () => {
  it("should return BASIC_EXPLANATION for mastery < 40%", () => {
    const decision = evaluateConceptMastery(0.35, 1, "Variables");
    expect(decision.action).toBe("BASIC_EXPLANATION");
  });

  it("should return PRACTICE_AND_EXAMPLES for mastery between 40% and 79%", () => {
    const decision1 = evaluateConceptMastery(0.40, 1, "Functions");
    expect(decision1.action).toBe("PRACTICE_AND_EXAMPLES");

    const decision2 = evaluateConceptMastery(0.75, 1, "Functions");
    expect(decision2.action).toBe("PRACTICE_AND_EXAMPLES");
  });

  it("should return ADVANCED_CHALLENGES for mastery >= 80%", () => {
    const decision = evaluateConceptMastery(0.85, 1, "Generics");
    expect(decision.action).toBe("ADVANCED_CHALLENGES");
  });

  it("should place student in the correct starting level based on concept mastery", () => {
    const levels = [
      { levelNumber: 1, levelId: 10, conceptIds: ["c1", "c2"] },
      { levelNumber: 2, levelId: 20, conceptIds: ["c3", "c4"] },
      { levelNumber: 3, levelId: 30, conceptIds: ["c5", "c6"] },
    ];

    // Mastered level 1 (c1, c2 >= 0.8), but not level 2
    const mastery = new Map<string, number>([
      ["c1", 0.9],
      ["c2", 0.85],
      ["c3", 0.3],
      ["c4", 0.4],
      ["c5", 0.1],
      ["c6", 0.1],
    ]);

    const placement = determinePlacementLevel(levels, mastery);
    expect(placement.recommendedLevelNumber).toBe(2);
    expect(placement.recommendedLevelId).toBe(20);
    expect(placement.unlockedLevelIds).toContain(10);
    expect(placement.unlockedLevelIds).toContain(20);
    expect(placement.unlockedLevelIds).not.toContain(30);
  });

  it("should require both passing exam score and high mastery to pass a level", () => {
    // Case 1: High exam, high mastery -> PASSED
    const passResult = evaluateLevelCompletion(0.85, [
      { conceptId: 1, mastery: 0.85 },
      { conceptId: 2, mastery: 0.90 },
    ]);
    expect(passResult.passed).toBe(true);
    expect(passResult.canUnlockNextLevel).toBe(true);
    expect(passResult.status).toBe("PASSED");

    // Case 2: High exam, but weak mastery -> MODERATE_REVIEW, cannot unlock next
    const weakMasteryResult = evaluateLevelCompletion(0.85, [
      { conceptId: 1, mastery: 0.50 },
      { conceptId: 2, mastery: 0.60 },
    ]);
    expect(weakMasteryResult.passed).toBe(false);
    expect(weakMasteryResult.canUnlockNextLevel).toBe(false);

    // Case 3: Failed exam -> NEEDS_REVISION
    const failedExamResult = evaluateLevelCompletion(0.40, [
      { conceptId: 1, mastery: 0.30 },
      { conceptId: 2, mastery: 0.35 },
    ]);
    expect(failedExamResult.passed).toBe(false);
    expect(failedExamResult.status).toBe("NEEDS_REVISION");
  });
});

describe("K-Means Clustering Algorithm", () => {
  it("should cluster student profiles into meaningful learning personas", () => {
    const students: StudentFeatureVector[] = [
      { studentId: 1, averageMastery: 0.20, averageAssessmentScore: 0.30, totalAttempts: 15, completionRate: 0.2 },
      { studentId: 2, averageMastery: 0.25, averageAssessmentScore: 0.35, totalAttempts: 12, completionRate: 0.25 },
      { studentId: 3, averageMastery: 0.60, averageAssessmentScore: 0.65, totalAttempts: 6, completionRate: 0.5 },
      { studentId: 4, averageMastery: 0.65, averageAssessmentScore: 0.70, totalAttempts: 5, completionRate: 0.55 },
      { studentId: 5, averageMastery: 0.92, averageAssessmentScore: 0.95, totalAttempts: 2, completionRate: 0.9 },
      { studentId: 6, averageMastery: 0.95, averageAssessmentScore: 0.98, totalAttempts: 2, completionRate: 0.95 },
    ];

    const result = runKMeans(students, 3);
    expect(result.clusters.length).toBe(3);
    expect(result.studentClusterMap.size).toBe(6);

    // Student 1 (struggling) should be in cluster 0
    const s1Cluster = result.studentClusterMap.get(1);
    expect(s1Cluster?.id).toBe(0);

    // Student 6 (advanced) should be in cluster 2
    const s6Cluster = result.studentClusterMap.get(6);
    expect(s6Cluster?.id).toBe(2);
  });
});

export interface BKTParameters {
  pL0: number; // Initial knowledge probability
  pT: number;  // Probability of learning (transition)
  pG: number;  // Probability of guessing correctly
  pS: number;  // Probability of slipping (incorrect despite knowing)
}

export const DEFAULT_BKT_PARAMS: BKTParameters = {
  pL0: 0.15,
  pT: 0.18,
  pG: 0.20,
  pS: 0.10,
};

export interface BKTUpdateResult {
  conceptId: number | string;
  isCorrect: boolean;
  priorProbability: number;      // P(L_t) before this observation
  posteriorProbability: number;  // P(L_t | obs) after observation
  newMasteryProbability: number; // P(L_{t+1}) updated for the next opportunity
  timestamp: string;
}

export interface BKTConceptState {
  conceptId: number | string;
  currentMastery: number; // P(L_t)
  parameters: BKTParameters;
  history: BKTUpdateResult[];
  lastUpdated: string;
}

/**
 * Computes posterior probability P(L_t | obs) using Bayes' theorem:
 * P(L | correct)   = (P(L) * (1 - S)) / [ P(L) * (1 - S) + (1 - P(L)) * G ]
 * P(L | incorrect) = (P(L) * S)       / [ P(L) * S + (1 - P(L)) * (1 - G) ]
 */
export function computePosterior(
  prior: number,
  isCorrect: boolean,
  params: BKTParameters = DEFAULT_BKT_PARAMS,
): number {
  const { pG, pS } = params;
  const pKnown = Math.min(Math.max(prior, 0.001), 0.999);

  if (isCorrect) {
    const numerator = pKnown * (1 - pS);
    const denominator = numerator + (1 - pKnown) * pG;
    return denominator === 0 ? pKnown : Math.min(Math.max(numerator / denominator, 0), 1);
  } else {
    const numerator = pKnown * pS;
    const denominator = numerator + (1 - pKnown) * (1 - pG);
    return denominator === 0 ? pKnown : Math.min(Math.max(numerator / denominator, 0), 1);
  }
}

/**
 * Computes next prior probability P(L_{t+1}) incorporating the learning transition:
 * P(L_{t+1}) = P(L_t | obs) + (1 - P(L_t | obs)) * P(T)
 */
export function computeNextPrior(
  posterior: number,
  params: BKTParameters = DEFAULT_BKT_PARAMS,
): number {
  const { pT } = params;
  const nextP = posterior + (1 - posterior) * pT;
  return Math.min(Math.max(nextP, 0), 1);
}

/**
 * Updates a student's BKT state after observing a single response (correct/incorrect).
 */
export function updateBKTState(
  currentState: BKTConceptState | null | undefined,
  conceptId: number | string,
  isCorrect: boolean,
  customParams?: Partial<BKTParameters>,
): { newState: BKTConceptState; result: BKTUpdateResult } {
  const params: BKTParameters = {
    ...DEFAULT_BKT_PARAMS,
    ...(currentState?.parameters ?? {}),
    ...(customParams ?? {}),
  };

  const prior = currentState ? currentState.currentMastery : params.pL0;
  const posterior = computePosterior(prior, isCorrect, params);
  const nextPrior = computeNextPrior(posterior, params);
  const now = new Date().toISOString();

  const result: BKTUpdateResult = {
    conceptId,
    isCorrect,
    priorProbability: Number(prior.toFixed(4)),
    posteriorProbability: Number(posterior.toFixed(4)),
    newMasteryProbability: Number(nextPrior.toFixed(4)),
    timestamp: now,
  };

  const newState: BKTConceptState = {
    conceptId,
    currentMastery: result.newMasteryProbability,
    parameters: params,
    history: [...(currentState?.history ?? []), result],
    lastUpdated: now,
  };

  return { newState, result };
}

/**
 * Evaluates a sequence of responses (e.g. from an assessment) for a concept.
 */
export function evaluateResponseSequence(
  responses: boolean[],
  initialPrior = DEFAULT_BKT_PARAMS.pL0,
  params = DEFAULT_BKT_PARAMS,
): BKTConceptState {
  let state: BKTConceptState = {
    conceptId: "sequence",
    currentMastery: initialPrior,
    parameters: params,
    history: [],
    lastUpdated: new Date().toISOString(),
  };

  for (const isCorrect of responses) {
    const { newState } = updateBKTState(state, state.conceptId, isCorrect, params);
    state = newState;
  }

  return state;
}

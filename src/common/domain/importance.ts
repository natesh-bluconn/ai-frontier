import { MAX_RELIABILITY_LEVEL, MIN_RELIABILITY_LEVEL, type ReliabilityLevel } from './sources.js';

export const IMPORTANCE_WEIGHTS = {
  industryImpact: 0.3,
  technicalSignificance: 0.25,
  audienceRelevance: 0.2,
  novelty: 0.15,
  sourceReliability: 0.1,
} as const;
export type ImportanceCriterion = keyof typeof IMPORTANCE_WEIGHTS;

export const MIN_IMPORTANCE_SCORE = 1;
export const MAX_IMPORTANCE_SCORE = 10;

/** A story scoring at least this is surfaced immediately in the review queue. */
export const SURFACE_IMMEDIATELY_SCORE = 8;

const IMPORTANCE_DECIMALS = 1;

function clampScore(value: number): number {
  return Math.min(MAX_IMPORTANCE_SCORE, Math.max(MIN_IMPORTANCE_SCORE, value));
}

/** Derives the `sourceReliability` criterion from the level (1 -> 10, 7 -> 1, linear). Not from the LLM. */
export function reliabilityLevelToScore(level: ReliabilityLevel): number {
  const span = MAX_RELIABILITY_LEVEL - MIN_RELIABILITY_LEVEL;
  const scoreSpan = MAX_IMPORTANCE_SCORE - MIN_IMPORTANCE_SCORE;
  return clampScore(MAX_IMPORTANCE_SCORE - ((level - MIN_RELIABILITY_LEVEL) / span) * scoreSpan);
}

/** Weighted importance rounded to one decimal. Only orders the review queue; it is not a truth score. */
export function computeImportanceScore(scores: Readonly<Record<ImportanceCriterion, number>>): number {
  const weighted =
    scores.industryImpact * IMPORTANCE_WEIGHTS.industryImpact +
    scores.technicalSignificance * IMPORTANCE_WEIGHTS.technicalSignificance +
    scores.audienceRelevance * IMPORTANCE_WEIGHTS.audienceRelevance +
    scores.novelty * IMPORTANCE_WEIGHTS.novelty +
    scores.sourceReliability * IMPORTANCE_WEIGHTS.sourceReliability;
  const factor = 10 ** IMPORTANCE_DECIMALS;
  // EPSILON avoids float edge cases such as 1.005 * 10 = 10.049999...
  return Math.round((weighted + Number.EPSILON) * factor) / factor;
}

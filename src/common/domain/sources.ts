export const SOURCE_TYPE = {
  RSS: 'RSS',
  API: 'API',
  WEBSITE: 'WEBSITE',
  AGGREGATOR: 'AGGREGATOR',
  RESEARCH: 'RESEARCH',
  SOCIAL: 'SOCIAL',
} as const;
export type SourceType = (typeof SOURCE_TYPE)[keyof typeof SOURCE_TYPE];

/** PRD 8.6: 1 is the most reliable, 7 the least. */
export const RELIABILITY_LEVEL = {
  OFFICIAL_ANNOUNCEMENT: 1,
  OFFICIAL_RESEARCH: 2,
  GOVERNMENT_INSTITUTIONAL: 3,
  ESTABLISHED_PUBLICATION: 4,
  INDUSTRY_ANALYST: 5,
  VERIFIED_SOCIAL: 6,
  UNVERIFIED_COMMUNITY: 7,
} as const;
export type ReliabilityLevel = (typeof RELIABILITY_LEVEL)[keyof typeof RELIABILITY_LEVEL];

export const MIN_RELIABILITY_LEVEL = RELIABILITY_LEVEL.OFFICIAL_ANNOUNCEMENT;
export const MAX_RELIABILITY_LEVEL = RELIABILITY_LEVEL.UNVERIFIED_COMMUNITY;

/** A source at this level or worse can never make an item `OFFICIAL` on its own. */
export const WEAK_RELIABILITY_THRESHOLD = RELIABILITY_LEVEL.VERIFIED_SOCIAL;

export const SOURCE_HEALTH = {
  NEVER_CHECKED: 'NEVER_CHECKED',
  HEALTHY: 'HEALTHY',
  DEGRADED: 'DEGRADED',
  FAILING: 'FAILING',
} as const;
export type SourceHealth = (typeof SOURCE_HEALTH)[keyof typeof SOURCE_HEALTH];

export const DEGRADED_FAILURE_THRESHOLD = 3;
export const FAILING_FAILURE_THRESHOLD = 10;

/** `consecutive_failures` in `[minFailures, maxFailures)`, optionally split on whether the source was ever checked. */
export interface SourceHealthRule {
  minFailures: number;
  /** Exclusive upper bound; `null` = no upper bound. */
  maxFailures: number | null;
  /** `undefined` = does not matter. */
  wasChecked: boolean | undefined;
}

/**
 * The single definition of health. `deriveSourceHealth` evaluates it in code and the `?health=` filter
 * turns the same rules into a database condition, so the two can never disagree.
 */
export const SOURCE_HEALTH_RULES: Readonly<Record<SourceHealth, SourceHealthRule>> = {
  FAILING: { minFailures: FAILING_FAILURE_THRESHOLD, maxFailures: null, wasChecked: undefined },
  DEGRADED: { minFailures: DEGRADED_FAILURE_THRESHOLD, maxFailures: FAILING_FAILURE_THRESHOLD, wasChecked: undefined },
  NEVER_CHECKED: { minFailures: 0, maxFailures: DEGRADED_FAILURE_THRESHOLD, wasChecked: false },
  HEALTHY: { minFailures: 0, maxFailures: DEGRADED_FAILURE_THRESHOLD, wasChecked: true },
};

export const MIN_POLLING_INTERVAL_MINUTES = 5;
export const MAX_POLLING_INTERVAL_MINUTES = 1440;
export const DEFAULT_POLLING_INTERVAL_MINUTES = 60;

function matchesRule(params: { rule: SourceHealthRule; wasChecked: boolean; consecutiveFailures: number }): boolean {
  const { rule, wasChecked, consecutiveFailures } = params;
  const isAboveMin = consecutiveFailures >= rule.minFailures;
  const isBelowMax = rule.maxFailures === null || consecutiveFailures < rule.maxFailures;
  return isAboveMin && isBelowMax && (rule.wasChecked === undefined || rule.wasChecked === wasChecked);
}

/** Pure health derivation from the collection counters. `isActive` is separate: a paused source keeps its health. */
export function deriveSourceHealth(params: { lastCheckedAt: Date | null; consecutiveFailures: number }): SourceHealth {
  const wasChecked = params.lastCheckedAt !== null;
  const orderedHealth: SourceHealth[] = [
    SOURCE_HEALTH.FAILING,
    SOURCE_HEALTH.DEGRADED,
    SOURCE_HEALTH.NEVER_CHECKED,
    SOURCE_HEALTH.HEALTHY,
  ];
  const matched = orderedHealth.find((health) =>
    matchesRule({ rule: SOURCE_HEALTH_RULES[health], wasChecked, consecutiveFailures: params.consecutiveFailures }),
  );
  // The rules cover every non-negative failure count, so this fallback is unreachable for valid data.
  return matched ?? SOURCE_HEALTH.HEALTHY;
}

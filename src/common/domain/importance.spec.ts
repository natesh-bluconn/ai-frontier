import { computeImportanceScore, reliabilityLevelToScore } from './importance.js';
import { canTransitionEditorialStatus, EDITORIAL_STATUS } from './statuses.js';
import { regionsMatchingFilter, GEOGRAPHIC_REGION } from './classification.js';

describe('importance', () => {
  it('maps reliability level 1 to 10 and level 7 to 1', () => {
    expect(reliabilityLevelToScore(1)).toBe(10);
    expect(reliabilityLevelToScore(7)).toBe(1);
  });

  it('keeps derived reliability scores inside 1..10', () => {
    for (const level of [1, 2, 3, 4, 5, 6, 7] as const) {
      const actual = reliabilityLevelToScore(level);

      expect(actual).toBeGreaterThanOrEqual(1);
      expect(actual).toBeLessThanOrEqual(10);
    }
  });

  it('rounds a score that sits on a float edge up to one decimal', () => {
    // 5.05 is stored as 5.04999...; it must round to 5.1, not 5.0
    const inputScores = {
      industryImpact: 5.05,
      technicalSignificance: 5.05,
      audienceRelevance: 5.05,
      novelty: 5.05,
      sourceReliability: 5.05,
    };

    expect(computeImportanceScore(inputScores)).toBe(5.1);
  });

  it('computes the weighted score rounded to one decimal', () => {
    const inputScores = {
      industryImpact: 8,
      technicalSignificance: 8,
      audienceRelevance: 8,
      novelty: 8,
      sourceReliability: 10,
    };

    const actual = computeImportanceScore(inputScores);

    expect(actual).toBe(8.2);
  });
});

describe('editorial transitions', () => {
  it('allows approving an article awaiting review', () => {
    expect(
      canTransitionEditorialStatus({ from: EDITORIAL_STATUS.AWAITING_REVIEW, to: EDITORIAL_STATUS.APPROVED }),
    ).toBe(true);
  });

  it('never allows jumping from awaiting review straight to published', () => {
    expect(
      canTransitionEditorialStatus({ from: EDITORIAL_STATUS.AWAITING_REVIEW, to: EDITORIAL_STATUS.PUBLISHED }),
    ).toBe(false);
  });
});

describe('regionsMatchingFilter', () => {
  it('lets a Hyderabad article match an India filter', () => {
    expect(regionsMatchingFilter(GEOGRAPHIC_REGION.INDIA)).toContain(GEOGRAPHIC_REGION.HYDERABAD);
  });
});

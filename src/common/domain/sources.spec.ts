import { $Enums } from '../../generated/prisma/client.js';
import { COMPANY_CATEGORY } from './classification.js';
import { ROLE } from './role.js';
import { deriveSourceHealth, SOURCE_HEALTH, SOURCE_TYPE } from './sources.js';

describe('deriveSourceHealth', () => {
  const checkedAt = new Date('2026-12-01T00:00:00Z');

  it.each([
    [null, 0, SOURCE_HEALTH.NEVER_CHECKED],
    [checkedAt, 0, SOURCE_HEALTH.HEALTHY],
    [checkedAt, 2, SOURCE_HEALTH.HEALTHY],
    [checkedAt, 3, SOURCE_HEALTH.DEGRADED],
    [checkedAt, 9, SOURCE_HEALTH.DEGRADED],
    [checkedAt, 10, SOURCE_HEALTH.FAILING],
    [null, 12, SOURCE_HEALTH.FAILING],
  ])('lastCheckedAt=%s failures=%i -> %s', (inputCheckedAt, inputFailures, expectedHealth) => {
    const actual = deriveSourceHealth({ lastCheckedAt: inputCheckedAt, consecutiveFailures: inputFailures });

    expect(actual).toBe(expectedHealth);
  });
});

describe('Prisma enums mirror the domain constants', () => {
  it('SourceType', () => {
    expect(Object.values($Enums.SourceType).sort()).toEqual(Object.values(SOURCE_TYPE).sort());
  });

  it('CompanyCategory', () => {
    expect(Object.values($Enums.CompanyCategory).sort()).toEqual(Object.values(COMPANY_CATEGORY).sort());
  });

  it('UserRole', () => {
    expect(Object.values($Enums.UserRole).sort()).toEqual(Object.values(ROLE).sort());
  });
});

import type { SourceHealth, SourceType } from '../../common/domain/index.js';

export type SourceConfig = Record<string, unknown>;

export interface NewsSourceDO {
  id: string;
  name: string;
  companyId: string | null;
  sourceUrl: string;
  feedUrl: string | null;
  sourceType: SourceType;
  pollingIntervalMinutes: number;
  reliabilityLevel: number;
  isActive: boolean;
  lastCheckedAt: Date | null;
  lastSuccessAt: Date | null;
  consecutiveFailures: number;
  config: SourceConfig;
  createdAt: Date;
  updatedAt: Date;
}

export interface SourceHealthSummary {
  status: SourceHealth;
  consecutiveFailures: number;
  lastCheckedAt: Date | null;
  lastSuccessAt: Date | null;
}

/** API shape: the stored source plus its derived health. */
export interface NewsSourceView extends NewsSourceDO {
  health: SourceHealthSummary;
}

export interface NewsSourceFilters {
  sourceType?: SourceType;
  companyId?: string;
  isActive?: boolean;
  health?: SourceHealth;
}

export interface CreateNewsSourceData {
  name: string;
  companyId: string | null;
  sourceUrl: string;
  feedUrl: string | null;
  sourceType: SourceType;
  pollingIntervalMinutes: number;
  reliabilityLevel: number;
  isActive: boolean;
  config: SourceConfig;
}

export type UpdateNewsSourceData = Partial<CreateNewsSourceData>;

export type NewsSourceWriteResult =
  | { status: 'OK'; source: NewsSourceDO }
  | { status: 'CONFLICT' }
  | { status: 'STALE' };

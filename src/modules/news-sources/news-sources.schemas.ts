import { z } from 'zod';
import {
  DEFAULT_POLLING_INTERVAL_MINUTES,
  MAX_POLLING_INTERVAL_MINUTES,
  MAX_RELIABILITY_LEVEL,
  MIN_POLLING_INTERVAL_MINUTES,
  MIN_RELIABILITY_LEVEL,
  SOURCE_HEALTH,
  SOURCE_TYPE,
} from '../../common/domain/index.js';
import { safeHttpUrlSchema } from '../../common/url/safe-url.js';
import { validateSourceTypeFields } from './source-config.schemas.js';

const MAX_NAME_LENGTH = 160;

export const sourceTypeSchema = z.enum(Object.values(SOURCE_TYPE));
export const sourceHealthSchema = z.enum(Object.values(SOURCE_HEALTH));

const urlSchema = safeHttpUrlSchema;

const baseFields = {
  name: z.string().trim().min(1).max(MAX_NAME_LENGTH),
  sourceUrl: urlSchema,
  feedUrl: urlSchema.nullable(),
  sourceType: sourceTypeSchema,
  pollingIntervalMinutes: z.number().int().min(MIN_POLLING_INTERVAL_MINUTES).max(MAX_POLLING_INTERVAL_MINUTES),
  reliabilityLevel: z.number().int().min(MIN_RELIABILITY_LEVEL).max(MAX_RELIABILITY_LEVEL),
  isActive: z.boolean(),
  config: z.record(z.string(), z.unknown()),
  companyId: z.uuid().nullable(),
};

/** Fields that define a source independent of any company reference, with create defaults. Also validates seed data. */
export const sourceDefinitionShape = {
  name: baseFields.name,
  sourceUrl: baseFields.sourceUrl,
  feedUrl: baseFields.feedUrl.default(null),
  sourceType: baseFields.sourceType,
  pollingIntervalMinutes: baseFields.pollingIntervalMinutes.default(DEFAULT_POLLING_INTERVAL_MINUTES),
  reliabilityLevel: baseFields.reliabilityLevel,
  isActive: baseFields.isActive.default(true),
  config: baseFields.config.default({}),
};

export const sourceDefinitionSchema = z.object(sourceDefinitionShape).superRefine((value, ctx) => {
  for (const issue of validateSourceTypeFields(value)) {
    ctx.addIssue({ code: 'custom', path: issue.path, message: issue.message });
  }
});
export type SourceDefinition = z.infer<typeof sourceDefinitionSchema>;

export const createSourceBodySchema = z
  .object({ ...sourceDefinitionShape, companyId: baseFields.companyId.default(null) })
  .superRefine((value, ctx) => {
    for (const issue of validateSourceTypeFields(value)) {
      ctx.addIssue({ code: 'custom', path: issue.path, message: issue.message });
    }
  });
export type CreateSourceBody = z.infer<typeof createSourceBodySchema>;

/** PATCH: any subset. The service merges it with the stored source and re-validates the result. */
export const updateSourceBodySchema = z
  .object(baseFields)
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'at least one field is required');
export type UpdateSourceBody = z.infer<typeof updateSourceBodySchema>;

const booleanQuerySchema = z.enum(['true', 'false']).transform((value) => value === 'true');

export const listSourcesFiltersSchema = z.object({
  type: sourceTypeSchema.optional(),
  companyId: z.uuid().optional(),
  isActive: booleanQuerySchema.optional(),
  health: sourceHealthSchema.optional(),
});
export type ListSourcesFilters = z.infer<typeof listSourcesFiltersSchema>;

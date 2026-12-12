import { z } from 'zod';
import { SOURCE_TYPE, type SourceType } from '../../common/domain/index.js';
import { findUnsafeUrls, safeHttpUrlSchema } from '../../common/url/safe-url.js';

const MAX_TEXT_LENGTH = 500;
const MAX_LIST_ITEMS = 50;

const noteSchema = z.string().trim().min(1).max(MAX_TEXT_LENGTH).optional();
const shortText = z.string().trim().min(1).max(MAX_TEXT_LENGTH);

export const API_PROVIDER = {
  NEWSAPI: 'newsapi',
  GDELT: 'gdelt',
  ARXIV: 'arxiv',
  GITHUB: 'github',
  HUGGINGFACE: 'huggingface',
} as const;

export const AGGREGATOR_PROVIDER = {
  GOOGLE_NEWS: 'google-news',
  NEWSAPI: 'newsapi',
  GDELT: 'gdelt',
} as const;

export const SOCIAL_PLATFORM = {
  X: 'x',
  LINKEDIN: 'linkedin',
  YOUTUBE: 'youtube',
} as const;

/** RSS/Atom: the feed URL itself is the top-level `feedUrl` (required for this type). */
export const rssConfigSchema = z.strictObject({ note: noteSchema });

const SECRET_PARAM_KEY_PATTERN = /(key|token|secret|password|passwd|authorization|credential)/i;

/**
 * Official or aggregator API: which provider client to use and its request parameters.
 * SECRETS NEVER GO HERE. API keys and tokens come only from environment variables (`ConfigService`);
 * `params` is stored in the database and returned by the admin API, so keys that look like secrets are rejected.
 */
export const apiConfigSchema = z.strictObject({
  provider: z.enum(Object.values(API_PROVIDER)),
  query: shortText.optional(),
  params: z
    .record(
      z.string().min(1).refine((key) => !SECRET_PARAM_KEY_PATTERN.test(key), 'looks like a secret: use an environment variable'),
      z.union([z.string(), z.number(), z.boolean()]),
    )
    .optional(),
  note: noteSchema,
});

/**
 * Website monitor. `listSelector` is required while the source is active; an inactive draft may omit it
 * (for example a source whose layout still has to be inspected by a person).
 */
export const websiteConfigSchema = z.strictObject({
  listSelector: shortText.optional(),
  linkAttr: shortText.optional(),
  titleSelector: shortText.optional(),
  dateSelector: shortText.optional(),
  requiresJs: z.boolean().optional(),
  note: noteSchema,
});

export const aggregatorConfigSchema = z.strictObject({
  provider: z.enum(Object.values(AGGREGATOR_PROVIDER)).optional(),
  query: shortText,
  note: noteSchema,
});

/** arXiv / Hugging Face / Papers with Code style research sources: at least `categories` or `query`. */
export const researchConfigSchema = z.strictObject({
  categories: z.array(shortText).max(MAX_LIST_ITEMS).optional(),
  query: shortText.optional(),
  note: noteSchema,
});

export const socialConfigSchema = z.strictObject({
  platform: z.enum(Object.values(SOCIAL_PLATFORM)),
  accountId: shortText,
  note: noteSchema,
});

const feedUrlSchema = safeHttpUrlSchema;
const optionalFeedSchema = feedUrlSchema.nullable();

/** The type-specific part of a source, discriminated on `sourceType`. */
export const sourceTypeFieldsSchema = z.discriminatedUnion('sourceType', [
  z.object({ sourceType: z.literal(SOURCE_TYPE.RSS), feedUrl: feedUrlSchema, config: rssConfigSchema }),
  z.object({ sourceType: z.literal(SOURCE_TYPE.API), feedUrl: optionalFeedSchema, config: apiConfigSchema }),
  z.object({ sourceType: z.literal(SOURCE_TYPE.WEBSITE), feedUrl: optionalFeedSchema, config: websiteConfigSchema }),
  z.object({ sourceType: z.literal(SOURCE_TYPE.AGGREGATOR), feedUrl: optionalFeedSchema, config: aggregatorConfigSchema }),
  z.object({ sourceType: z.literal(SOURCE_TYPE.RESEARCH), feedUrl: optionalFeedSchema, config: researchConfigSchema }),
  z.object({ sourceType: z.literal(SOURCE_TYPE.SOCIAL), feedUrl: optionalFeedSchema, config: socialConfigSchema }),
]);

export interface SourceFieldIssue {
  path: Array<string | number>;
  message: string;
}

export interface SourceTypeFieldsInput {
  sourceType: SourceType;
  feedUrl: string | null;
  config: unknown;
  isActive: boolean;
}

/**
 * Validates `config` and `feedUrl` for the source type, plus the cross-field rules:
 * an active WEBSITE source needs `listSelector`; a RESEARCH source needs `categories` or `query`.
 * Returns an empty list when valid. Shared by the create schema, the PATCH merge and the seed.
 */
export function validateSourceTypeFields(input: SourceTypeFieldsInput): SourceFieldIssue[] {
  const parsed = sourceTypeFieldsSchema.safeParse({
    sourceType: input.sourceType,
    feedUrl: input.feedUrl,
    config: input.config,
  });
  if (!parsed.success) {
    return parsed.error.issues.map((issue) => ({
      path: issue.path.filter((segment): segment is string | number => typeof segment !== 'symbol'),
      message: issue.message,
    }));
  }
  const unsafeUrls = findUnsafeUrls(input.config, ['config']);
  if (unsafeUrls.length > 0) {
    return unsafeUrls;
  }
  const fields = parsed.data;
  if (fields.sourceType === SOURCE_TYPE.WEBSITE && input.isActive && fields.config.listSelector === undefined) {
    return [{ path: ['config', 'listSelector'], message: 'is required for an active WEBSITE source' }];
  }
  if (
    fields.sourceType === SOURCE_TYPE.RESEARCH &&
    fields.config.categories === undefined &&
    fields.config.query === undefined
  ) {
    return [{ path: ['config'], message: 'RESEARCH sources need categories or query' }];
  }
  return [];
}

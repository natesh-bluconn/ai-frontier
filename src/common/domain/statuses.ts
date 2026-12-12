export const COLLECTION_STATUS = {
  COLLECTED: 'COLLECTED',
  NORMALIZED: 'NORMALIZED',
  DUPLICATE: 'DUPLICATE',
  FILTERED_OUT: 'FILTERED_OUT',
  QUEUED: 'QUEUED',
  FAILED: 'FAILED',
} as const;
export type CollectionStatus = (typeof COLLECTION_STATUS)[keyof typeof COLLECTION_STATUS];

export const PROCESSING_STATUS = {
  PENDING: 'PENDING',
  CLASSIFIED: 'CLASSIFIED',
  VERIFIED: 'VERIFIED',
  DRAFTED: 'DRAFTED',
  FAILED: 'FAILED',
} as const;
export type ProcessingStatus = (typeof PROCESSING_STATUS)[keyof typeof PROCESSING_STATUS];

export const VERIFICATION_STATUS = {
  OFFICIAL: 'OFFICIAL',
  REPORTED: 'REPORTED',
  UNVERIFIED: 'UNVERIFIED',
  RUMOUR: 'RUMOUR',
  CONFLICTING: 'CONFLICTING',
} as const;
export type VerificationStatus = (typeof VERIFICATION_STATUS)[keyof typeof VERIFICATION_STATUS];

export const EDITORIAL_STATUS = {
  AWAITING_REVIEW: 'AWAITING_REVIEW',
  IN_EDIT: 'IN_EDIT',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  REPROCESS_REQUESTED: 'REPROCESS_REQUESTED',
  PUBLISHED: 'PUBLISHED',
  UNPUBLISHED: 'UNPUBLISHED',
} as const;
export type EditorialStatus = (typeof EDITORIAL_STATUS)[keyof typeof EDITORIAL_STATUS];

/**
 * Allowed editorial transitions. Anything else must be answered with a 409.
 * `APPROVED -> PUBLISHED` and `PUBLISHED -> UNPUBLISHED` are editor actions only.
 * `REPROCESS_REQUESTED -> AWAITING_REVIEW` is made by the processing pipeline.
 */
export const EDITORIAL_TRANSITIONS: Readonly<Record<EditorialStatus, readonly EditorialStatus[]>> = {
  AWAITING_REVIEW: ['IN_EDIT', 'APPROVED', 'REJECTED', 'REPROCESS_REQUESTED'],
  IN_EDIT: ['AWAITING_REVIEW', 'APPROVED', 'REJECTED'],
  APPROVED: ['PUBLISHED'],
  REJECTED: [],
  REPROCESS_REQUESTED: ['AWAITING_REVIEW'],
  PUBLISHED: ['UNPUBLISHED'],
  UNPUBLISHED: [],
};

export function canTransitionEditorialStatus(params: { from: EditorialStatus; to: EditorialStatus }): boolean {
  return EDITORIAL_TRANSITIONS[params.from].includes(params.to);
}

export const ARTICLE_SOURCE_RELEVANCE = {
  PRIMARY: 'PRIMARY',
  SUPPORTING: 'SUPPORTING',
  CONTRADICTING: 'CONTRADICTING',
} as const;
export type ArticleSourceRelevance = (typeof ARTICLE_SOURCE_RELEVANCE)[keyof typeof ARTICLE_SOURCE_RELEVANCE];

export const BRIEFING_TYPE = {
  DAILY: 'DAILY',
  WEEKLY: 'WEEKLY',
} as const;
export type BriefingType = (typeof BRIEFING_TYPE)[keyof typeof BRIEFING_TYPE];

export const CATEGORY = {
  GLOBAL_AI: 'GLOBAL_AI',
  HYDERABAD_AI: 'HYDERABAD_AI',
  INDIA_AI: 'INDIA_AI',
  AI_COMPANIES: 'AI_COMPANIES',
  AI_MODELS: 'AI_MODELS',
  AI_TOOLS: 'AI_TOOLS',
  AI_RESEARCH: 'AI_RESEARCH',
  AI_STARTUPS: 'AI_STARTUPS',
  AI_ENGINEERING: 'AI_ENGINEERING',
  AI_BUSINESS: 'AI_BUSINESS',
  AI_POLICY: 'AI_POLICY',
  AI_INTERVIEWS: 'AI_INTERVIEWS',
} as const;
export type Category = (typeof CATEGORY)[keyof typeof CATEGORY];

export const ANNOUNCEMENT_TYPE = {
  MODEL_RELEASE: 'MODEL_RELEASE',
  PRODUCT_LAUNCH: 'PRODUCT_LAUNCH',
  RESEARCH: 'RESEARCH',
  FUNDING: 'FUNDING',
  STARTUP: 'STARTUP',
  POLICY: 'POLICY',
  DEVELOPER_TOOLS: 'DEVELOPER_TOOLS',
  INFRASTRUCTURE: 'INFRASTRUCTURE',
  PARTNERSHIP: 'PARTNERSHIP',
  EVENT: 'EVENT',
  OTHER: 'OTHER',
} as const;
export type AnnouncementType = (typeof ANNOUNCEMENT_TYPE)[keyof typeof ANNOUNCEMENT_TYPE];

export const GEOGRAPHIC_REGION = {
  HYDERABAD: 'HYDERABAD',
  INDIA: 'INDIA',
  GLOBAL: 'GLOBAL',
} as const;
export type GeographicRegion = (typeof GEOGRAPHIC_REGION)[keyof typeof GEOGRAPHIC_REGION];

/** Regions that match a filter on the given region: a `HYDERABAD` article also counts for `INDIA`. */
export function regionsMatchingFilter(region: GeographicRegion): readonly GeographicRegion[] {
  if (region === GEOGRAPHIC_REGION.INDIA) {
    return [GEOGRAPHIC_REGION.INDIA, GEOGRAPHIC_REGION.HYDERABAD];
  }
  return [region];
}

/** PRD section 7 groups. A company belongs to exactly one. */
export const COMPANY_CATEGORY = {
  AI_LAB: 'AI_LAB', // 7.1 research and model companies
  BIG_TECH: 'BIG_TECH', // 7.2
  AI_INFRASTRUCTURE: 'AI_INFRASTRUCTURE', // 7.3
  DEVELOPER_TOOLS: 'DEVELOPER_TOOLS', // 7.4
  GENERATIVE_MEDIA: 'GENERATIVE_MEDIA', // 7.5 image, audio and video AI
  INDIA_ECOSYSTEM: 'INDIA_ECOSYSTEM', // 7.6 Indian startups, organizations and initiatives
  HYDERABAD_ECOSYSTEM: 'HYDERABAD_ECOSYSTEM', // 7.6 Hyderabad startups, hubs and initiatives
  ACADEMIC_INSTITUTION: 'ACADEMIC_INSTITUTION', // 7.6 universities and research institutes
  GOVERNMENT: 'GOVERNMENT', // 7.6 government bodies and missions
} as const;
export type CompanyCategory = (typeof COMPANY_CATEGORY)[keyof typeof COMPANY_CATEGORY];

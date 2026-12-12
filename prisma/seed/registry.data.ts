import { COMPANY_CATEGORY, SOURCE_TYPE, type CompanyCategory, type SourceType } from '../../src/common/domain/index.js';

/**
 * Registry seed data (PRD sections 7, 8 and 21). Data only, never code paths.
 *
 * Rules followed here:
 * - No guessed feed URLs. A feed is set only where it is a well-known official feed; every other
 *   source is a WEBSITE draft with `feedUrl: null`, `isActive: false` and a `config.note`.
 * - Nothing here was fetched or verified over the network. Activate a source in the admin API once a person
 *   has checked its URL, feed and selectors.
 */

export interface SeedCompany {
  name: string;
  website: string | null;
  headquarters: string | null;
  country: string | null;
  category: CompanyCategory;
}

export interface SeedSource {
  /** Company name from `SEED_COMPANIES`, or null for a source with no company. */
  companyName: string | null;
  name: string;
  sourceUrl: string;
  feedUrl: string | null;
  sourceType: SourceType;
  pollingIntervalMinutes: number;
  reliabilityLevel: number;
  isActive: boolean;
  config: Record<string, unknown>;
}

const C = COMPANY_CATEGORY;

export const SEED_COMPANIES: readonly SeedCompany[] = [
  // 7.1 AI research and model companies
  { name: 'OpenAI', website: 'https://openai.com', headquarters: 'San Francisco', country: 'US', category: C.AI_LAB },
  { name: 'Anthropic', website: 'https://www.anthropic.com', headquarters: 'San Francisco', country: 'US', category: C.AI_LAB },
  { name: 'Google DeepMind', website: 'https://deepmind.google', headquarters: 'London', country: 'GB', category: C.AI_LAB },
  { name: 'xAI', website: 'https://x.ai', headquarters: null, country: 'US', category: C.AI_LAB },
  { name: 'DeepSeek', website: 'https://www.deepseek.com', headquarters: 'Hangzhou', country: 'CN', category: C.AI_LAB },
  { name: 'Mistral AI', website: 'https://mistral.ai', headquarters: 'Paris', country: 'FR', category: C.AI_LAB },
  { name: 'Cohere', website: 'https://cohere.com', headquarters: 'Toronto', country: 'CA', category: C.AI_LAB },
  { name: 'AI21 Labs', website: 'https://www.ai21.com', headquarters: 'Tel Aviv', country: 'IL', category: C.AI_LAB },
  // 7.2 Big technology companies
  { name: 'Microsoft', website: 'https://www.microsoft.com', headquarters: 'Redmond', country: 'US', category: C.BIG_TECH },
  { name: 'Meta', website: 'https://www.meta.com', headquarters: 'Menlo Park', country: 'US', category: C.BIG_TECH },
  { name: 'Amazon', website: 'https://www.amazon.com', headquarters: 'Seattle', country: 'US', category: C.BIG_TECH },
  { name: 'Apple', website: 'https://www.apple.com', headquarters: 'Cupertino', country: 'US', category: C.BIG_TECH },
  { name: 'IBM', website: 'https://www.ibm.com', headquarters: 'Armonk', country: 'US', category: C.BIG_TECH },
  { name: 'Oracle', website: 'https://www.oracle.com', headquarters: null, country: 'US', category: C.BIG_TECH },
  { name: 'Salesforce', website: 'https://www.salesforce.com', headquarters: 'San Francisco', country: 'US', category: C.BIG_TECH },
  // 7.3 AI infrastructure
  { name: 'NVIDIA', website: 'https://www.nvidia.com', headquarters: 'Santa Clara', country: 'US', category: C.AI_INFRASTRUCTURE },
  { name: 'AMD', website: 'https://www.amd.com', headquarters: 'Santa Clara', country: 'US', category: C.AI_INFRASTRUCTURE },
  { name: 'Intel', website: 'https://www.intel.com', headquarters: 'Santa Clara', country: 'US', category: C.AI_INFRASTRUCTURE },
  { name: 'Cerebras', website: 'https://www.cerebras.ai', headquarters: null, country: 'US', category: C.AI_INFRASTRUCTURE },
  { name: 'Groq', website: 'https://groq.com', headquarters: null, country: 'US', category: C.AI_INFRASTRUCTURE },
  // 7.4 AI developer tools
  { name: 'Cursor', website: 'https://cursor.com', headquarters: null, country: 'US', category: C.DEVELOPER_TOOLS },
  { name: 'GitHub', website: 'https://github.com', headquarters: 'San Francisco', country: 'US', category: C.DEVELOPER_TOOLS },
  { name: 'Replit', website: 'https://replit.com', headquarters: null, country: 'US', category: C.DEVELOPER_TOOLS },
  { name: 'Lovable', website: 'https://lovable.dev', headquarters: 'Stockholm', country: 'SE', category: C.DEVELOPER_TOOLS },
  { name: 'Windsurf', website: 'https://windsurf.com', headquarters: null, country: null, category: C.DEVELOPER_TOOLS },
  { name: 'Hugging Face', website: 'https://huggingface.co', headquarters: null, country: null, category: C.DEVELOPER_TOOLS },
  // 7.5 Image, audio and video AI
  { name: 'Midjourney', website: 'https://www.midjourney.com', headquarters: null, country: 'US', category: C.GENERATIVE_MEDIA },
  { name: 'Runway', website: 'https://runwayml.com', headquarters: null, country: 'US', category: C.GENERATIVE_MEDIA },
  { name: 'Black Forest Labs', website: 'https://bfl.ai', headquarters: null, country: 'DE', category: C.GENERATIVE_MEDIA },
  { name: 'ElevenLabs', website: 'https://elevenlabs.io', headquarters: null, country: null, category: C.GENERATIVE_MEDIA },
  { name: 'Stability AI', website: 'https://stability.ai', headquarters: 'London', country: 'GB', category: C.GENERATIVE_MEDIA },
  // 7.6 Indian and Hyderabad ecosystem
  { name: 'T-Hub', website: 'https://t-hub.co', headquarters: 'Hyderabad', country: 'IN', category: C.HYDERABAD_ECOSYSTEM },
  { name: 'IIIT Hyderabad', website: 'https://www.iiit.ac.in', headquarters: 'Hyderabad', country: 'IN', category: C.ACADEMIC_INSTITUTION },
  { name: 'University of Hyderabad', website: 'https://uohyd.ac.in', headquarters: 'Hyderabad', country: 'IN', category: C.ACADEMIC_INSTITUTION },
  { name: 'Government of Telangana', website: 'https://www.telangana.gov.in', headquarters: 'Hyderabad', country: 'IN', category: C.GOVERNMENT },
  { name: 'IndiaAI', website: 'https://indiaai.gov.in', headquarters: null, country: 'IN', category: C.GOVERNMENT },
];

const NEEDS_VERIFICATION_NOTE =
  'Feed and listing selectors need verification by a person before this source is activated.';

/** An official page with no verified feed: a WEBSITE draft, inactive until a person checks it. */
function websiteDraft(params: { companyName: string | null; name: string; sourceUrl: string; reliabilityLevel?: number }): SeedSource {
  return {
    companyName: params.companyName,
    name: params.name,
    sourceUrl: params.sourceUrl,
    feedUrl: null,
    sourceType: SOURCE_TYPE.WEBSITE,
    pollingIntervalMinutes: 60,
    reliabilityLevel: params.reliabilityLevel ?? 1,
    isActive: false,
    config: { note: NEEDS_VERIFICATION_NOTE },
  };
}

function officialFeed(params: { companyName: string; name: string; sourceUrl: string; feedUrl: string }): SeedSource {
  return {
    companyName: params.companyName,
    name: params.name,
    sourceUrl: params.sourceUrl,
    feedUrl: params.feedUrl,
    sourceType: SOURCE_TYPE.RSS,
    pollingIntervalMinutes: 60,
    reliabilityLevel: 1,
    isActive: true,
    config: {},
  };
}

function arxivCategory(category: string): SeedSource {
  return {
    companyName: null,
    name: `arXiv ${category}`,
    sourceUrl: `https://arxiv.org/list/${category}/recent`,
    feedUrl: `https://rss.arxiv.org/rss/${category}`,
    sourceType: SOURCE_TYPE.RESEARCH,
    pollingIntervalMinutes: 360,
    reliabilityLevel: 2,
    isActive: true,
    config: { categories: [category] },
  };
}

export const SEED_SOURCES: readonly SeedSource[] = [
  // Well-known official feeds (still worth a quick human check)
  officialFeed({ companyName: 'NVIDIA', name: 'NVIDIA Blog', sourceUrl: 'https://blogs.nvidia.com/', feedUrl: 'https://blogs.nvidia.com/feed/' }),
  officialFeed({ companyName: 'Hugging Face', name: 'Hugging Face Blog', sourceUrl: 'https://huggingface.co/blog', feedUrl: 'https://huggingface.co/blog/feed.xml' }),
  officialFeed({ companyName: 'GitHub', name: 'GitHub Blog', sourceUrl: 'https://github.blog/', feedUrl: 'https://github.blog/feed/' }),
  officialFeed({ companyName: 'GitHub', name: 'GitHub Changelog', sourceUrl: 'https://github.blog/changelog/', feedUrl: 'https://github.blog/changelog/feed/' }),
  officialFeed({ companyName: 'Amazon', name: 'AWS Machine Learning Blog', sourceUrl: 'https://aws.amazon.com/blogs/machine-learning/', feedUrl: 'https://aws.amazon.com/blogs/machine-learning/feed/' }),

  // Research
  arxivCategory('cs.AI'),
  arxivCategory('cs.LG'),
  arxivCategory('cs.CL'),
  {
    companyName: 'Hugging Face',
    name: 'Hugging Face Models API',
    sourceUrl: 'https://huggingface.co/api/models',
    feedUrl: null,
    sourceType: SOURCE_TYPE.API,
    pollingIntervalMinutes: 360,
    reliabilityLevel: 2,
    isActive: false,
    config: { provider: 'huggingface', note: 'Query and request parameters need to be defined and verified before activation.' },
  },
  {
    companyName: 'GitHub',
    name: 'GitHub Repository Search API',
    sourceUrl: 'https://api.github.com/search/repositories',
    feedUrl: null,
    sourceType: SOURCE_TYPE.API,
    pollingIntervalMinutes: 360,
    reliabilityLevel: 2,
    isActive: false,
    config: { provider: 'github', query: 'topic:llm', params: { sort: 'stars', order: 'desc' }, note: 'Needs an API token and verification before activation.' },
  },

  // PRD 8.1 official sources: listing pages without a verified feed
  websiteDraft({ companyName: 'OpenAI', name: 'OpenAI News', sourceUrl: 'https://openai.com/news' }),
  websiteDraft({ companyName: 'Google DeepMind', name: 'Google DeepMind Blog', sourceUrl: 'https://deepmind.google/blog/' }),
  websiteDraft({ companyName: 'Anthropic', name: 'Anthropic News', sourceUrl: 'https://www.anthropic.com/news' }),
  websiteDraft({ companyName: 'Meta', name: 'Meta AI Blog', sourceUrl: 'https://ai.meta.com/blog/' }),
  websiteDraft({ companyName: 'Microsoft', name: 'Microsoft AI News', sourceUrl: 'https://news.microsoft.com/source/topics/ai/' }),
  websiteDraft({ companyName: 'Mistral AI', name: 'Mistral AI News', sourceUrl: 'https://mistral.ai/news' }),

  // Other monitored companies (PRD 7): URLs are best-known pages, all unverified
  websiteDraft({ companyName: 'xAI', name: 'xAI News', sourceUrl: 'https://x.ai/news' }),
  websiteDraft({ companyName: 'DeepSeek', name: 'DeepSeek', sourceUrl: 'https://www.deepseek.com/' }),
  websiteDraft({ companyName: 'Cohere', name: 'Cohere Blog', sourceUrl: 'https://cohere.com/blog' }),
  websiteDraft({ companyName: 'AI21 Labs', name: 'AI21 Labs Blog', sourceUrl: 'https://www.ai21.com/blog' }),
  websiteDraft({ companyName: 'Apple', name: 'Apple Machine Learning Research', sourceUrl: 'https://machinelearning.apple.com/' }),
  websiteDraft({ companyName: 'IBM', name: 'IBM Research Blog', sourceUrl: 'https://research.ibm.com/blog' }),
  websiteDraft({ companyName: 'Oracle', name: 'Oracle AI and Data Science Blog', sourceUrl: 'https://blogs.oracle.com/ai-and-datascience/' }),
  websiteDraft({ companyName: 'Salesforce', name: 'Salesforce Newsroom', sourceUrl: 'https://www.salesforce.com/news/' }),
  websiteDraft({ companyName: 'AMD', name: 'AMD Newsroom', sourceUrl: 'https://www.amd.com/en/newsroom.html' }),
  websiteDraft({ companyName: 'Intel', name: 'Intel Newsroom', sourceUrl: 'https://newsroom.intel.com/' }),
  websiteDraft({ companyName: 'Cerebras', name: 'Cerebras Blog', sourceUrl: 'https://www.cerebras.ai/blog' }),
  websiteDraft({ companyName: 'Groq', name: 'Groq News', sourceUrl: 'https://groq.com/news' }),
  websiteDraft({ companyName: 'Cursor', name: 'Cursor Blog', sourceUrl: 'https://cursor.com/blog' }),
  websiteDraft({ companyName: 'Replit', name: 'Replit Blog', sourceUrl: 'https://blog.replit.com/' }),
  websiteDraft({ companyName: 'Lovable', name: 'Lovable Blog', sourceUrl: 'https://lovable.dev/blog' }),
  websiteDraft({ companyName: 'Windsurf', name: 'Windsurf Blog', sourceUrl: 'https://windsurf.com/blog' }),
  websiteDraft({ companyName: 'Midjourney', name: 'Midjourney Updates', sourceUrl: 'https://updates.midjourney.com/' }),
  websiteDraft({ companyName: 'Runway', name: 'Runway News', sourceUrl: 'https://runwayml.com/news' }),
  websiteDraft({ companyName: 'Black Forest Labs', name: 'Black Forest Labs Blog', sourceUrl: 'https://bfl.ai/blog' }),
  websiteDraft({ companyName: 'ElevenLabs', name: 'ElevenLabs Blog', sourceUrl: 'https://elevenlabs.io/blog' }),
  websiteDraft({ companyName: 'Stability AI', name: 'Stability AI News', sourceUrl: 'https://stability.ai/news' }),

  // India and Hyderabad (government and institutional announcements: level 3)
  websiteDraft({ companyName: 'T-Hub', name: 'T-Hub', sourceUrl: 'https://t-hub.co/', reliabilityLevel: 3 }),
  websiteDraft({ companyName: 'IIIT Hyderabad', name: 'IIIT Hyderabad News', sourceUrl: 'https://www.iiit.ac.in/news/', reliabilityLevel: 3 }),
  websiteDraft({ companyName: 'University of Hyderabad', name: 'University of Hyderabad', sourceUrl: 'https://uohyd.ac.in/', reliabilityLevel: 3 }),
  websiteDraft({ companyName: 'Government of Telangana', name: 'Government of Telangana', sourceUrl: 'https://www.telangana.gov.in/', reliabilityLevel: 3 }),
  websiteDraft({ companyName: 'IndiaAI', name: 'IndiaAI', sourceUrl: 'https://indiaai.gov.in/', reliabilityLevel: 3 }),
  websiteDraft({ companyName: null, name: 'Press Information Bureau (India)', sourceUrl: 'https://pib.gov.in/', reliabilityLevel: 3 }),

  // Aggregators (discovery only, level 4); terms of use and API keys need a person's review
  {
    companyName: null,
    name: 'Google News: artificial intelligence',
    sourceUrl: 'https://news.google.com/rss/search?q=artificial+intelligence',
    feedUrl: 'https://news.google.com/rss/search?q=artificial+intelligence',
    sourceType: SOURCE_TYPE.AGGREGATOR,
    pollingIntervalMinutes: 60,
    reliabilityLevel: 4,
    isActive: false,
    config: { provider: 'google-news', query: 'artificial intelligence', note: 'Review terms of use and the query before activation.' },
  },
  {
    companyName: null,
    name: 'GDELT: artificial intelligence',
    sourceUrl: 'https://api.gdeltproject.org/api/v2/doc/doc',
    feedUrl: null,
    sourceType: SOURCE_TYPE.AGGREGATOR,
    pollingIntervalMinutes: 120,
    reliabilityLevel: 4,
    isActive: false,
    config: { provider: 'gdelt', query: 'artificial intelligence', note: 'Request parameters need verification before activation.' },
  },
  {
    companyName: null,
    name: 'NewsAPI: artificial intelligence',
    sourceUrl: 'https://newsapi.org/',
    feedUrl: null,
    sourceType: SOURCE_TYPE.AGGREGATOR,
    pollingIntervalMinutes: 120,
    reliabilityLevel: 4,
    isActive: false,
    config: { provider: 'newsapi', query: 'artificial intelligence', note: 'Needs an API key and plan review before activation.' },
  },
];

import { validateSourceTypeFields } from './source-config.schemas.js';

const FEED = 'https://example.com/feed.xml';

function issuesFor(input: { sourceType: Parameters<typeof validateSourceTypeFields>[0]['sourceType']; feedUrl?: string | null; config: unknown; isActive?: boolean }): string[] {
  return validateSourceTypeFields({ feedUrl: null, isActive: true, ...input }).map(
    (issue) => `${issue.path.join('.')}: ${issue.message}`,
  );
}

describe('validateSourceTypeFields', () => {
  describe('RSS', () => {
    it('accepts a feed URL with an empty config', () => {
      expect(issuesFor({ sourceType: 'RSS', feedUrl: FEED, config: {} })).toEqual([]);
    });

    it('requires a feed URL', () => {
      expect(issuesFor({ sourceType: 'RSS', feedUrl: null, config: {} })).not.toEqual([]);
    });

    it('rejects unknown config keys', () => {
      expect(issuesFor({ sourceType: 'RSS', feedUrl: FEED, config: { listSelector: 'a' } })).not.toEqual([]);
    });
  });

  describe('API', () => {
    it('accepts a provider and query', () => {
      expect(issuesFor({ sourceType: 'API', config: { provider: 'arxiv', query: 'cat:cs.AI' } })).toEqual([]);
    });

    it('rejects an unknown provider and a missing provider', () => {
      expect(issuesFor({ sourceType: 'API', config: { provider: 'nope', query: 'x' } })).not.toEqual([]);
      expect(issuesFor({ sourceType: 'API', config: { query: 'x' } })).not.toEqual([]);
    });

    it('does not require a query', () => {
      expect(issuesFor({ sourceType: 'API', config: { provider: 'huggingface' } })).toEqual([]);
    });

    it.each(['api_key', 'apiKey', 'Authorization', 'access_token', 'client_secret', 'password'])(
      'rejects a secret-looking param key %s (secrets come from env only)',
      (inputKey) => {
        const actual = issuesFor({ sourceType: 'API', config: { provider: 'github', params: { [inputKey]: 'abc' } } });

        expect(actual).not.toEqual([]);
      },
    );

    it('accepts ordinary params', () => {
      expect(issuesFor({ sourceType: 'API', config: { provider: 'github', params: { sort: 'stars', per_page: 50 } } })).toEqual([]);
    });
  });

  describe('WEBSITE', () => {
    it('accepts a list selector', () => {
      expect(issuesFor({ sourceType: 'WEBSITE', config: { listSelector: 'a[href^="/news/"]', requiresJs: false } })).toEqual([]);
    });

    it('requires a list selector while active', () => {
      expect(issuesFor({ sourceType: 'WEBSITE', config: {} })).toEqual(['config.listSelector: is required for an active WEBSITE source']);
    });

    it('allows an inactive draft without a selector', () => {
      expect(issuesFor({ sourceType: 'WEBSITE', config: { note: 'verify' }, isActive: false })).toEqual([]);
    });
  });

  describe('AGGREGATOR', () => {
    it('needs a query', () => {
      expect(issuesFor({ sourceType: 'AGGREGATOR', config: { provider: 'gdelt', query: 'ai' } })).toEqual([]);
      expect(issuesFor({ sourceType: 'AGGREGATOR', config: {} })).not.toEqual([]);
    });
  });

  describe('RESEARCH', () => {
    it('needs categories or a query', () => {
      expect(issuesFor({ sourceType: 'RESEARCH', config: { categories: ['cs.AI'] } })).toEqual([]);
      expect(issuesFor({ sourceType: 'RESEARCH', config: { query: 'llm' } })).toEqual([]);
      expect(issuesFor({ sourceType: 'RESEARCH', config: {} })).toEqual(['config: RESEARCH sources need categories or query']);
    });
  });

  describe('SOCIAL', () => {
    it('needs platform and account id', () => {
      expect(issuesFor({ sourceType: 'SOCIAL', config: { platform: 'youtube', accountId: 'abc' } })).toEqual([]);
      expect(issuesFor({ sourceType: 'SOCIAL', config: { platform: 'myspace', accountId: 'abc' } })).not.toEqual([]);
    });
  });

  it.each([
    'https://user:pw@example.com/feed.xml',
    'http://localhost/feed.xml',
    'http://127.0.0.1/feed.xml',
    'file:///etc/passwd',
    'javascript:alert(1)',
  ])('rejects the unsafe feed URL %s', (inputFeed) => {
    expect(issuesFor({ sourceType: 'RSS', feedUrl: inputFeed, config: {} })).not.toEqual([]);
  });

  it('rejects an unsafe URL anywhere in config, but not free text', () => {
    expect(issuesFor({ sourceType: 'WEBSITE', config: { listSelector: 'a', note: 'https://user:pw@example.com/x' } })).not.toEqual([]);
    expect(issuesFor({ sourceType: 'API', config: { provider: 'github', params: { callback: 'http://10.0.0.1/hook' } } })).not.toEqual([]);
    expect(issuesFor({ sourceType: 'API', config: { provider: 'github', query: 'topic:llm language:ts' } })).toEqual([]);
  });

  it('rejects a non-http feed URL', () => {
    expect(issuesFor({ sourceType: 'API', feedUrl: 'ftp://x.test/feed', config: { provider: 'github', query: 'x' } })).not.toEqual([]);
  });
});

import { describeUnsafeUrl, findUnsafeUrls } from './safe-url.js';

describe('describeUnsafeUrl', () => {
  it.each([
    'https://example.com/blog',
    'http://news.example.org/feed.xml?x=1',
    'https://sub.domain.example.co.in:8443/path',
  ])('accepts %s', (inputUrl) => {
    expect(describeUnsafeUrl(inputUrl)).toBeNull();
  });

  it.each([
    ['javascript:alert(1)', 'http or https'],
    ['file:///etc/passwd', 'http or https'],
    ['ftp://example.com/feed', 'http or https'],
    ['data:text/html,hi', 'http or https'],
    ['https://user:pass@example.com/', 'username or password'],
    ['https://user@example.com/', 'username or password'],
    ['http://localhost:3000/', 'localhost'],
    ['http://LOCALHOST/', 'localhost'],
    ['http://app.localhost/', 'localhost'],
    ['http://127.0.0.1/', 'IP address'],
    ['http://169.254.169.254/latest/meta-data', 'IP address'],
    ['http://[::1]/', 'IP address'],
    ['http://2130706433/', 'IP address'],
    ['not a url', 'valid absolute URL'],
  ])('rejects %s', (inputUrl, expectedFragment) => {
    expect(describeUnsafeUrl(inputUrl)).toContain(expectedFragment);
  });
});

describe('findUnsafeUrls', () => {
  it('finds unsafe URLs nested in config and ignores plain text', () => {
    const inputConfig = {
      query: 'cat:cs.AI',
      note: 'see docs',
      params: { endpoint: 'https://user:pw@example.com/api', ok: 'https://example.com/x' },
      list: ['http://127.0.0.1/a'],
    };

    const actual = findUnsafeUrls(inputConfig);

    expect(actual.map((issue) => issue.path.join('.'))).toEqual(['params.endpoint', 'list.0']);
  });
});

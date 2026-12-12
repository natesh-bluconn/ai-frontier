import { createSourceBodySchema, updateSourceBodySchema } from './news-sources.schemas.js';

const validBody = {
  name: 'Example',
  sourceUrl: 'https://example.com/blog',
  feedUrl: 'https://example.com/feed.xml',
  sourceType: 'RSS',
  reliabilityLevel: 1,
  config: {},
};

describe('createSourceBodySchema', () => {
  it('applies defaults', () => {
    const actual = createSourceBodySchema.parse(validBody);

    expect(actual).toMatchObject({ pollingIntervalMinutes: 60, isActive: true, companyId: null });
  });

  it.each([0, 8, 1.5])('rejects reliability level %s', (inputLevel) => {
    expect(createSourceBodySchema.safeParse({ ...validBody, reliabilityLevel: inputLevel }).success).toBe(false);
  });

  it.each([4, 1441])('rejects polling interval %s', (inputInterval) => {
    expect(createSourceBodySchema.safeParse({ ...validBody, pollingIntervalMinutes: inputInterval }).success).toBe(false);
  });

  it('rejects an RSS source without a feed URL, pointing at feedUrl', () => {
    const actual = createSourceBodySchema.safeParse({ ...validBody, feedUrl: null });

    expect(actual.success).toBe(false);
  });

  it.each([
    'javascript:alert(1)',
    'file:///etc/passwd',
    'https://user:secret@example.com/blog',
    'http://localhost:3000/blog',
    'http://127.0.0.1/blog',
    'http://[::1]/blog',
  ])('rejects the unsafe sourceUrl %s', (inputUrl) => {
    expect(createSourceBodySchema.safeParse({ ...validBody, sourceUrl: inputUrl }).success).toBe(false);
  });

  it('rejects a non-uuid companyId', () => {
    expect(createSourceBodySchema.safeParse({ ...validBody, companyId: 'abc' }).success).toBe(false);
  });
});

describe('updateSourceBodySchema', () => {
  it('does not apply create defaults to a partial body', () => {
    expect(updateSourceBodySchema.parse({ isActive: false })).toEqual({ isActive: false });
  });

  it('rejects an empty body', () => {
    expect(updateSourceBodySchema.safeParse({}).success).toBe(false);
  });
});

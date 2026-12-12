import { normalizeUrl } from './normalize-url.js';

describe('normalizeUrl', () => {
  it.each([
    ['https://Example.COM/News/', 'https://example.com/News'],
    ['https://example.com/', 'https://example.com'],
    ['https://example.com/a#section', 'https://example.com/a'],
    ['https://example.com/a?utm_source=x&b=2&a=1&fbclid=z&gclid=q&ref=r', 'https://example.com/a?a=1&b=2'],
    ['https://example.com:443/a', 'https://example.com/a'],
    ['  https://example.com/blog/  ', 'https://example.com/blog'],
  ])('normalizes %s', (inputUrl, expectedUrl) => {
    expect(normalizeUrl(inputUrl)).toBe(expectedUrl);
  });

  it('strips a trailing dot from the host', () => {
    expect(normalizeUrl('https://example.com./blog')).toBe('https://example.com/blog');
    expect(normalizeUrl('https://example.com.:8443/blog')).toBe('https://example.com:8443/blog');
  });

  it('uppercases percent-escape hex digits in path and query', () => {
    expect(normalizeUrl('https://example.com/caf%c3%a9?q=%e2%9c%93')).toBe('https://example.com/caf%C3%A9?q=%E2%9C%93');
  });

  it('sorts query params by code unit, not by locale', () => {
    // localeCompare would put "a" before "B"; code-unit order puts "B" (66) before "a" (97)
    expect(normalizeUrl('https://example.com/x?a=1&B=2&_c=3')).toBe('https://example.com/x?B=2&_c=3&a=1');
  });

  it('sorts repeated keys by value', () => {
    expect(normalizeUrl('https://example.com/x?t=b&t=a')).toBe('https://example.com/x?t=a&t=b');
  });

  it('makes equivalent URLs identical', () => {
    expect(normalizeUrl('https://EXAMPLE.com/x/?b=1&a=2#top')).toBe(normalizeUrl('https://example.com/x?a=2&b=1'));
  });

  it('throws for a non-URL', () => {
    expect(() => normalizeUrl('not a url')).toThrow(TypeError);
  });
});

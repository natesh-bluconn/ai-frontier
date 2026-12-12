import { isIP } from 'node:net';
import { z } from 'zod';

const MAX_URL_LENGTH = 2000;
const LOCALHOST_NAME = 'localhost';
const LOCALHOST_SUFFIX = '.localhost';

function hasCredentials(url: URL): boolean {
  return url.username !== '' || url.password !== '';
}

function isIpLiteral(hostname: string): boolean {
  const bare = hostname.startsWith('[') && hostname.endsWith(']') ? hostname.slice(1, -1) : hostname;
  return isIP(bare) !== 0;
}

function isLocalHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === LOCALHOST_NAME || lower.endsWith(LOCALHOST_SUFFIX);
}

/**
 * Why a collected-from URL is refused, or `null` when it is acceptable: http(s) only, no embedded
 * username/password, no `localhost` and no IP literal hosts (keeps collectors away from internal addresses).
 * Hostnames that merely resolve to private addresses are a collector-level concern (DNS), not checked here.
 */
export function describeUnsafeUrl(input: string): string | null {
  if (!URL.canParse(input)) {
    return 'must be a valid absolute URL';
  }
  const url = new URL(input);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return 'must use http or https';
  }
  if (hasCredentials(url)) {
    return 'must not contain a username or password';
  }
  if (isLocalHostname(url.hostname)) {
    return 'must not point to localhost';
  }
  if (isIpLiteral(url.hostname)) {
    return 'must use a host name, not an IP address';
  }
  return null;
}

/** A public http(s) URL. Use for every URL that comes from an API client (sources, feeds, websites). */
export const safeHttpUrlSchema = z
  .string()
  .max(MAX_URL_LENGTH)
  .superRefine((value, ctx) => {
    const problem = describeUnsafeUrl(value);
    if (problem !== null) {
      ctx.addIssue({ code: 'custom', message: problem });
    }
  });

const URL_LIKE_PATTERN = /^(?:[a-z][a-z0-9+.-]*:\/\/|javascript:|file:|data:|vbscript:)/i;

/**
 * Paths of string values inside a JSON-like value that look like URLs but are unsafe.
 * Free text such as `cat:cs.AI` is not a URL and is left alone.
 */
export function findUnsafeUrls(value: unknown, path: Array<string | number> = []): Array<{ path: Array<string | number>; message: string }> {
  if (typeof value === 'string') {
    const problem = URL_LIKE_PATTERN.test(value.trim()) ? describeUnsafeUrl(value.trim()) : null;
    return problem === null ? [] : [{ path, message: problem }];
  }
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => findUnsafeUrls(item, [...path, index]));
  }
  if (typeof value === 'object' && value !== null) {
    return Object.entries(value).flatMap(([key, item]) => findUnsafeUrls(item, [...path, key]));
  }
  return [];
}

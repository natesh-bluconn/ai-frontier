const TRACKING_PARAMS = new Set(['ref', 'fbclid', 'gclid']);
const TRACKING_PREFIX = 'utm_';
const PERCENT_ESCAPE_PATTERN = /%[0-9a-f]{2}/gi;

/** Plain code-unit comparison: locale independent, so the result is the same on every machine. */
function compareCodeUnits(a: string, b: string): number {
  if (a < b) {
    return -1;
  }
  return a > b ? 1 : 0;
}

function uppercasePercentEscapes(value: string): string {
  return value.replace(PERCENT_ESCAPE_PATTERN, (escape) => escape.toUpperCase());
}

/**
 * Canonical URL for dedupe and uniqueness (news-domain rules): lowercase scheme and host without a trailing
 * dot, no fragment, no `utm_*` / `ref` / `fbclid` / `gclid` params, remaining params sorted by code unit,
 * percent-escapes in upper case, no trailing slash.
 * Throws `TypeError` for a string that is not an absolute URL; validate with Zod first.
 */
export function normalizeUrl(input: string): string {
  const url = new URL(input.trim());
  const kept = [...url.searchParams.entries()]
    .filter(([key]) => !key.toLowerCase().startsWith(TRACKING_PREFIX) && !TRACKING_PARAMS.has(key.toLowerCase()))
    .sort(([keyA, valueA], [keyB, valueB]) => compareCodeUnits(keyA, keyB) || compareCodeUnits(valueA, valueB));
  const search = new URLSearchParams(kept).toString();
  const hostname = url.hostname.replace(/\.$/, '');
  const host = url.port === '' ? hostname : `${hostname}:${url.port}`;
  const pathname = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : '';
  return uppercasePercentEscapes(`${url.protocol}//${host}${pathname}${search === '' ? '' : `?${search}`}`);
}

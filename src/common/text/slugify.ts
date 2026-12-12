const MAX_SLUG_LENGTH = 80;
const FALLBACK_SLUG = 'item';

/** Lowercase ASCII slug: accents stripped, non-alphanumerics collapsed to single hyphens. */
export function slugify(input: string): string {
  const slug = input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/g, '');
  return slug.length > 0 ? slug : FALLBACK_SLUG;
}

/** First free slug among `base`, `base-2`, `base-3`, ... given the slugs already taken. */
export function pickFreeSlug(params: { base: string; takenSlugs: ReadonlySet<string> }): string {
  const { base, takenSlugs } = params;
  if (!takenSlugs.has(base)) {
    return base;
  }
  let suffix = 2;
  while (takenSlugs.has(`${base}-${suffix}`)) {
    suffix += 1;
  }
  return `${base}-${suffix}`;
}

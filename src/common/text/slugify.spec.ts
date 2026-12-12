import { pickFreeSlug, slugify } from './slugify.js';

describe('slugify', () => {
  it.each([
    ['Google DeepMind', 'google-deepmind'],
    ['AI21 Labs', 'ai21-labs'],
    ['  Mistral   AI  ', 'mistral-ai'],
    ['Crème & Brûlée', 'creme-and-brulee'],
    ['T-Hub', 't-hub'],
    ['!!!', 'item'],
  ])('slugifies %s', (inputName, expectedSlug) => {
    expect(slugify(inputName)).toBe(expectedSlug);
  });

  it('caps the length without a trailing hyphen', () => {
    const actual = slugify(`${'a'.repeat(79)} b`);

    expect(actual.length).toBeLessThanOrEqual(80);
    expect(actual.endsWith('-')).toBe(false);
  });
});

describe('pickFreeSlug', () => {
  it('returns the base when free', () => {
    expect(pickFreeSlug({ base: 'x', takenSlugs: new Set() })).toBe('x');
  });

  it('skips taken suffixes', () => {
    expect(pickFreeSlug({ base: 'x', takenSlugs: new Set(['x', 'x-2']) })).toBe('x-3');
  });
});

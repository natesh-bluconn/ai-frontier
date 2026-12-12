import { toInputJson } from './prisma-errors.js';

describe('toInputJson', () => {
  it('drops undefined keys and keeps nested values', () => {
    const actual = toInputJson({ a: 1, b: undefined, c: { d: [1, 'x', null] } });

    expect(actual).toEqual({ a: 1, c: { d: [1, 'x', null] } });
  });

  it('turns null or undefined into an empty object', () => {
    expect(toInputJson(undefined)).toEqual({});
    expect(toInputJson(null)).toEqual({});
  });
});

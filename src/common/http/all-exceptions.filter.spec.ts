import { BadRequestException, NotFoundException } from '@nestjs/common';
import { z } from 'zod';
import { toErrorBody } from './all-exceptions.filter.js';

describe('toErrorBody', () => {
  it('maps NotFoundException to the standard shape', () => {
    const actual = toErrorBody(new NotFoundException('Article x not found'));

    expect(actual).toEqual({ statusCode: 404, error: 'Not Found', message: 'Article x not found' });
  });

  it('joins message arrays', () => {
    const actual = toErrorBody(new BadRequestException(['a', 'b']));

    expect(actual.message).toBe('a; b');
    expect(actual.statusCode).toBe(400);
  });

  it('maps ZodError to 400', () => {
    const inputError = z.object({ name: z.string() }).safeParse({}).error;

    const actual = toErrorBody(inputError);

    expect(actual.statusCode).toBe(400);
    expect(actual.message).toContain('name');
  });

  it('hides details of unknown errors', () => {
    const actual = toErrorBody(new Error('db password leaked'));

    expect(actual).toEqual({ statusCode: 500, error: 'Internal Server Error', message: 'Internal server error' });
  });
});

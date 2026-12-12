import { z } from 'zod';
import { Prisma } from '../../generated/prisma/client.js';

const UNIQUE_VIOLATION_CODE = 'P2002';
const RECORD_NOT_FOUND_CODE = 'P2025';

export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === UNIQUE_VIOLATION_CODE;
}

export function isRecordNotFound(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === RECORD_NOT_FOUND_CODE;
}

/**
 * Prisma `Json` input from an already validated value. Round-trips through JSON (drops `undefined`
 * keys) and checks the result with Zod instead of trusting `JSON.parse`'s `any`.
 */
export function toInputJson(value: unknown): Prisma.InputJsonValue {
  const parsed = z.json().parse(JSON.parse(JSON.stringify(value ?? {})));
  return parsed === null ? {} : parsed;
}

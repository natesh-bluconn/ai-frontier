import { z } from 'zod';

const MAX_PASSWORD_LENGTH = 128;
const MAX_EMAIL_LENGTH = 254;

export const loginBodySchema = z.object({
  email: z.email().max(MAX_EMAIL_LENGTH),
  password: z.string().min(1).max(MAX_PASSWORD_LENGTH),
});
export type LoginBody = z.infer<typeof loginBodySchema>;

export const accessTokenPayloadSchema = z.object({
  jti: z.string().min(1),
});

export const ROLE = {
  EDITOR: 'EDITOR',
  ADMIN: 'ADMIN',
} as const;
export type Role = (typeof ROLE)[keyof typeof ROLE];

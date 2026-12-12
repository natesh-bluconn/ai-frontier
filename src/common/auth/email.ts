/** Canonical form of an email for storage and lookup. Used by the repository and the admin seed. */
export function normalizeEmail(email: string): string {
  return email.trim().normalize('NFC').toLowerCase();
}

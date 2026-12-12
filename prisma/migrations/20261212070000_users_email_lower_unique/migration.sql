-- Emails are compared case-insensitively. The app normalizes to lower case, this enforces it in the database.
CREATE UNIQUE INDEX "users_email_lower_key" ON "users" (lower("email"));

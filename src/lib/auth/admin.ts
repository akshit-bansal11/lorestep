import type { AdminCandidate } from "@/types/auth/auth";

/**
 * Whether this signed-in user owns the site: a VERIFIED email listed in `ADMIN_EMAILS` (comma
 * separated, compared trimmed and case-insensitively). Unset or empty means nobody (fail closed).
 */
export function isAdmin(user: AdminCandidate | null | undefined): boolean {
  if (user?.emailVerified !== true) return false;
  const email = user.email?.trim().toLowerCase() ?? "";
  if (email === "") return false;
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .some((entry) => entry.trim().toLowerCase() === email);
}

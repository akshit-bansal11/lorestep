import type { AdminCandidate, AdminDenialReason } from "@/types/auth/auth";

const adminEmails = () =>
  (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry !== "");

/**
 * Whether this signed-in user owns the site: a VERIFIED email listed in `ADMIN_EMAILS` (comma
 * separated, compared trimmed and case-insensitively). Unset or empty means nobody (fail closed).
 */
export function isAdmin(user: AdminCandidate | null | undefined): boolean {
  if (user?.emailVerified !== true) return false;
  const email = user.email?.trim().toLowerCase() ?? "";
  if (email === "") return false;
  return adminEmails().includes(email);
}

/** Why `isAdmin` refused this signed-in user, for the server log only: it names nobody. */
export function adminDenialReason(user: AdminCandidate): AdminDenialReason {
  if (adminEmails().length === 0) return "unset";
  return user.emailVerified === true ? "no_match" : "unverified";
}

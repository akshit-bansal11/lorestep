import { BEARER_SCHEME } from "@/constants/http/http";
import { isAdmin } from "@/lib/auth/admin";
import { neonAuth } from "@/lib/auth/neon-auth";
import { authUnavailable } from "@/lib/auth/neon-result";
import { HttpError } from "@/lib/http/http-error";

/** The one answer for "not allowed" and "no such thing", so admin routes reveal neither (API-02). */
export const notFoundError = () => new HttpError(404, "not_found", "Not found.");

/**
 * The owner's user id, by session cookie only. Signed out, a bearer token, an unverified or
 * unlisted email: all 404. Neon Auth unreachable = 503 (fail closed, BE-06).
 */
export async function requireAdmin(request: Request): Promise<string> {
  if (BEARER_SCHEME.test(request.headers.get("authorization") ?? "")) throw notFoundError();
  const result = await neonAuth()
    .getSession()
    .catch(() => {
      throw authUnavailable();
    });
  if (result.error !== null && result.error !== undefined) throw authUnavailable();
  const user = result.data?.user;
  if (user === null || user === undefined || !isAdmin(user)) throw notFoundError();
  return user.id;
}

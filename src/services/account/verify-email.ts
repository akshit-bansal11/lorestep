import { cookies } from "next/headers";

import { SESSION_CACHE_COOKIES } from "@/constants/auth/auth";
import { neonAuth } from "@/lib/auth/neon-auth";
import { HttpError } from "@/lib/http/http-error";
import { neonOtpResultSchema } from "@/schemas/account/verify-email";
import type { OtpApi } from "@/types/account/account";

const unavailable = () =>
  new HttpError(
    503,
    "auth_unavailable",
    "Email verification is unavailable right now. Try again shortly.",
  );

/**
 * A Neon Auth refusal as ours. The SDK drops Better Auth's own error code (`INVALID_OTP` and the
 * rest are not in its map) but keeps the status and message, so those are what tell them apart.
 * Only status and code are logged: never the message, email or code.
 */
function refused(error: { status?: number; code?: string; message?: string }): HttpError {
  console.warn("Email verification refused", { status: error.status, code: error.code });
  const message = error.message ?? "";
  if (error.status === 429 || /too many attempts/i.test(message)) {
    return new HttpError(429, "too_many_attempts", "Too many tries. Wait, then send a new code.");
  }
  if (/otp expired/i.test(message)) {
    return new HttpError(400, "code_expired", "That code has expired. Send a new one.");
  }
  if (/invalid otp/i.test(message)) {
    return new HttpError(400, "invalid_code", "That code is not right. Check it and try again.");
  }
  return unavailable();
}

/**
 * The session's own user, read from Neon Auth and not from the cached cookie, so a verification
 * made elsewhere is seen. The SDK skips its cache only for the string `"true"`.
 */
async function freshUser() {
  const { data, error } = await neonAuth()
    .getSession({ query: { disableCookieCache: "true" } })
    .catch(() => {
      throw unavailable();
    });
  if (error !== null && error !== undefined) throw unavailable();
  const user = data?.user;
  if (user === null || user === undefined) {
    throw new HttpError(401, "unauthorized", "Sign in to continue.");
  }
  return user;
}

/**
 * Expire both session-data caches (ours and Neon's), which may still say unverified. The next read
 * then asks Neon Auth. `delete()` would not do: a `__Secure-` cookie is only replaced with `Secure`.
 */
async function dropSessionCache(): Promise<void> {
  const store = await cookies();
  for (const name of SESSION_CACHE_COOKIES) {
    store.set(name, "", { maxAge: 0, path: "/", secure: true, httpOnly: true, sameSite: "lax" });
  }
}

const isOtpApi = (value: unknown): value is OtpApi =>
  typeof value === "object" &&
  value !== null &&
  // Read, not `in`: the SDK's proxy only answers property reads.
  typeof Reflect.get(value, "sendVerificationOtp") === "function" &&
  typeof Reflect.get(value, "verifyEmail") === "function";

function otpApi(): OtpApi {
  const api: unknown = neonAuth().emailOtp;
  if (!isOtpApi(api)) throw unavailable();
  return api;
}

/** Await one `emailOtp` call: a throw or an unreadable answer is 503, a refusal ours. */
async function checked(call: Promise<unknown>): Promise<void> {
  const answer = neonOtpResultSchema.safeParse(
    await call.catch(() => {
      throw unavailable();
    }),
  );
  if (!answer.success) throw unavailable();
  if (answer.data.error) throw refused(answer.data.error);
}

/** Mail a code to the session's email, unless it is already verified. */
export async function sendVerificationCode(): Promise<{ verified: boolean }> {
  const { email, emailVerified } = await freshUser();
  if (emailVerified) {
    await dropSessionCache();
    return { verified: true };
  }
  await checked(otpApi().sendVerificationOtp({ email, type: "email-verification" }));
  return { verified: false };
}

/**
 * Check a code against the session's email. If Neon Auth signs the user in on success, it is this
 * same account: the email is the session's own and unique.
 */
export async function confirmVerificationCode(otp: string): Promise<{ verified: boolean }> {
  const { email, emailVerified } = await freshUser();
  if (!emailVerified) {
    await checked(otpApi().verifyEmail({ email, otp }));
  }
  await dropSessionCache();
  return { verified: true };
}

import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST as confirm } from "@/app/api/v1/account/verify-email/confirm/route";
import { POST as send } from "@/app/api/v1/account/verify-email/send/route";
import { SESSION_CACHE_COOKIES } from "@/constants/auth/auth";
import { HttpError } from "@/lib/http/http-error";

const { getSession, sendOtp, verifyEmail, rateLimit, assertSameOrigin, setCookie } = vi.hoisted(
  () => ({
    getSession: vi.fn(),
    sendOtp: vi.fn(),
    verifyEmail: vi.fn(),
    rateLimit: vi.fn(),
    assertSameOrigin: vi.fn(),
    setCookie: vi.fn(),
  }),
);

vi.mock("next/headers", () => ({ cookies: async () => ({ set: setCookie }) }));
vi.mock("@/lib/auth/neon-auth", () => ({
  neonAuth: () => ({
    getSession,
    emailOtp: { sendVerificationOtp: sendOtp, verifyEmail },
  }),
}));
vi.mock("@/lib/db/rate-limit", () => ({ rateLimit }));
vi.mock("@/lib/http/assert-same-origin", () => ({ assertSameOrigin }));

const USER = { id: "user-a", email: "a@example.com", name: "A", emailVerified: false };
const signedIn = (user: typeof USER | null) =>
  getSession.mockResolvedValue({ data: user === null ? null : { user }, error: null });

const ROUTES = [
  ["send", send, "verify-send:user-a", 3, 3600],
  ["confirm", confirm, "verify-confirm:user-a", 5, 600],
] as const;

const call = (
  handler: typeof send,
  body: unknown = { otp: "123456" },
  headers: Record<string, string> = {},
) =>
  handler(
    new NextRequest("https://lorestep.test/api/v1/account/verify-email", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
    }),
  );

const codeOf = async (response: Response) => (await response.json()).error.code;

describe("email verification routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    signedIn(USER);
    rateLimit.mockResolvedValue({ allowed: true, retryAfterSec: 30 });
    sendOtp.mockResolvedValue({ data: { success: true }, error: null });
    verifyEmail.mockResolvedValue({ data: { status: true }, error: null });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe.each(ROUTES)("%s", (_name, handler, bucket, limit, windowSec) => {
    const nothingAsked = () => {
      expect(sendOtp).not.toHaveBeenCalled();
      expect(verifyEmail).not.toHaveBeenCalled();
    };

    it("answers 401 when signed out", async () => {
      signedIn(null);
      expect((await call(handler)).status).toBe(401);
      nothingAsked();
    });

    it("refuses a bearer token", async () => {
      const response = await call(handler, {}, { authorization: "Bearer token" });
      expect(response.status).toBe(401);
      nothingAsked();
    });

    it("refuses a cross-origin request", async () => {
      assertSameOrigin.mockImplementationOnce(() => {
        throw new HttpError(403, "csrf_failed", "Reload the page and try again.");
      });
      expect((await call(handler)).status).toBe(403);
      nothingAsked();
    });

    it("counts per user and answers 429 past the cap", async () => {
      rateLimit.mockResolvedValue({ allowed: false, retryAfterSec: 30 });
      expect((await call(handler)).status).toBe(429);
      expect(rateLimit).toHaveBeenCalledWith(bucket, limit, windowSec);
      nothingAsked();
    });

    it("fails closed while the limiter store is down", async () => {
      rateLimit.mockResolvedValue({ allowed: true, retryAfterSec: 30, unavailable: true });
      expect((await call(handler)).status).toBe(503);
      nothingAsked();
    });

    it("answers 503 during a Neon Auth outage", async () => {
      getSession.mockResolvedValue({ data: null, error: { status: 502 } });
      expect((await call(handler)).status).toBe(503);
      nothingAsked();
    });

    it("answers a harmless success for a verified account and drops the cache", async () => {
      signedIn({ ...USER, emailVerified: true });
      const response = await call(handler);
      expect(await response.json()).toEqual({ data: { verified: true } });
      expect(setCookie).toHaveBeenCalledTimes(SESSION_CACHE_COOKIES.length);
      nothingAsked();
    });
  });

  it("mails the session's email, never one from the body", async () => {
    const response = await call(send, { email: "other@example.com" });

    expect(await response.json()).toEqual({ data: { verified: false } });
    expect(sendOtp).toHaveBeenCalledWith({ email: USER.email, type: "email-verification" });
    expect(getSession).toHaveBeenCalledWith({ query: { disableCookieCache: "true" } });
  });

  it("checks the code against the session's email and drops the cache", async () => {
    const response = await call(confirm, { otp: " 123456 ", email: "other@example.com" });

    expect(await response.json()).toEqual({ data: { verified: true } });
    expect(verifyEmail).toHaveBeenCalledWith({ email: USER.email, otp: "123456" });
    for (const name of SESSION_CACHE_COOKIES) {
      expect(setCookie).toHaveBeenCalledWith(
        name,
        "",
        expect.objectContaining({ maxAge: 0, secure: true }),
      );
    }
  });

  it("answers 400 for a body without a numeric code", async () => {
    expect((await call(confirm, { otp: "abc" })).status).toBe(400);
    expect((await call(confirm, {})).status).toBe(400);
    expect(verifyEmail).not.toHaveBeenCalled();
  });

  it.each([
    [400, "Invalid OTP", 400, "invalid_code"],
    [400, "OTP expired", 400, "code_expired"],
    [403, "Too many attempts", 429, "too_many_attempts"],
    [429, "Too many requests", 429, "too_many_attempts"],
    [403, "Invalid origin", 503, "auth_unavailable"],
    [502, "down", 503, "auth_unavailable"],
  ])("maps Neon's %i %s to %i %s", async (status, message, expected, code) => {
    verifyEmail.mockResolvedValue({ data: null, error: { status, message, code: "x" } });
    const response = await call(confirm);

    expect(response.status).toBe(expected);
    expect(await codeOf(response)).toBe(code);
    expect(setCookie).not.toHaveBeenCalled();
    expect(console.warn).toHaveBeenCalledWith("Email verification refused", { status, code: "x" });
  });

  it("answers 503 when the mail cannot be sent", async () => {
    sendOtp.mockRejectedValueOnce(new Error("boom"));
    expect((await call(send)).status).toBe(503);
  });
});

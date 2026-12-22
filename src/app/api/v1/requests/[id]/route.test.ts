import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PATCH } from "@/app/api/v1/requests/[id]/route";

const { getSession, rateLimit, assertSameOrigin, setRequestStatus } = vi.hoisted(() => ({
  getSession: vi.fn(),
  rateLimit: vi.fn(),
  assertSameOrigin: vi.fn(),
  setRequestStatus: vi.fn(),
}));

vi.mock("@/lib/auth/neon-auth", () => ({ neonAuth: () => ({ getSession }) }));
vi.mock("@/lib/db/rate-limit", () => ({ rateLimit }));
vi.mock("@/lib/http/assert-same-origin", () => ({ assertSameOrigin }));
vi.mock("@/services/requests/requests-service", () => ({ setRequestStatus }));

const ID = "0b7c2c0e-6c2f-4b8a-9d0e-1f2a3b4c5d6e";
const OWNER = { id: "owner", email: "owner@example.com", emailVerified: true };

const signedIn = (user: unknown) => getSession.mockResolvedValue({ data: { user }, error: null });

const patch = (id = ID) =>
  PATCH(
    new NextRequest(`https://lorestep.test/api/v1/requests/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: "done" }),
    }),
    { params: Promise.resolve({ id }) },
  );

describe("PATCH /api/v1/requests/:id", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("ADMIN_EMAILS", OWNER.email);
    signedIn(OWNER);
    rateLimit.mockResolvedValue({ allowed: true, retryAfterSec: 30 });
    setRequestStatus.mockResolvedValue(true);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("lets the owner set the status", async () => {
    expect((await patch()).status).toBe(204);
    expect(setRequestStatus).toHaveBeenCalledWith(ID, "done");
  });

  it.each([
    ["signed out", null, OWNER.email],
    ["a non-admin", { ...OWNER, email: "visitor@example.com" }, OWNER.email],
    ["an unverified email", { ...OWNER, emailVerified: false }, OWNER.email],
    ["an unset ADMIN_EMAILS", OWNER, ""],
  ])("answers the same 404 to %s", async (_name, user, listed) => {
    vi.stubEnv("ADMIN_EMAILS", listed);
    signedIn(user);
    const response = await patch();
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: { code: "not_found", message: "Not found." } });
    expect(setRequestStatus).not.toHaveBeenCalled();
  });

  it("answers 404 for a malformed or unknown id", async () => {
    expect((await patch("1; drop")).status).toBe(404);
    setRequestStatus.mockResolvedValueOnce(false);
    expect((await patch()).status).toBe(404);
  });
});

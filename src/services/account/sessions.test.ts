import { beforeEach, describe, expect, it, vi } from "vitest";

import { HttpError } from "@/lib/http/http-error";
import {
  listDeviceSessions,
  readDeviceList,
  revokeDeviceSession,
} from "@/services/account/sessions";

const { listSessions, revokeSession } = vi.hoisted(() => ({
  listSessions: vi.fn(),
  revokeSession: vi.fn(),
}));

vi.mock("@/lib/auth/neon-auth", () => ({ neonAuth: () => ({ listSessions, revokeSession }) }));

const OLD = {
  id: "s1",
  token: "token-1",
  userAgent: "Firefox",
  createdAt: "2026-11-01T00:00:00.000Z",
  expiresAt: "2026-12-01T00:00:00.000Z",
};
/** What `@neon/auth` 0.8.2 returns for Better Auth's 403 `SESSION_NOT_FRESH`. */
const NOT_FRESH = {
  data: null,
  error: { status: 403, code: "feature_not_supported", message: "Session is not fresh" },
};
const NEW = {
  id: "s2",
  token: "token-2",
  userAgent: undefined,
  createdAt: new Date("2026-11-05T00:00:00.000Z"),
  expiresAt: new Date("2026-12-05T00:00:00.000Z"),
};

describe("account sessions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listSessions.mockResolvedValue({ data: [OLD, NEW], error: null });
    revokeSession.mockResolvedValue({ data: { status: true }, error: null });
  });

  it("lists display fields only, newest first, never a token", async () => {
    const sessions = await listDeviceSessions();

    expect(sessions).toEqual([
      {
        id: "s2",
        userAgent: null,
        createdAt: "2026-11-05T00:00:00.000Z",
        expiresAt: "2026-12-05T00:00:00.000Z",
      },
      { id: "s1", userAgent: "Firefox", createdAt: OLD.createdAt, expiresAt: OLD.expiresAt },
    ]);
    expect(JSON.stringify(sessions)).not.toContain("token");
  });

  it("revokes a listed session by its token", async () => {
    await expect(revokeDeviceSession("s1")).resolves.toBe(true);
    expect(revokeSession).toHaveBeenCalledWith({ token: "token-1" });
  });

  it("refuses an id that is not in the caller's own list", async () => {
    await expect(revokeDeviceSession("someone-elses")).resolves.toBe(false);
    expect(revokeSession).not.toHaveBeenCalled();
  });

  it("answers 503 when Neon Auth reports an error", async () => {
    listSessions.mockResolvedValueOnce({ data: null, error: { status: 500, message: "down" } });

    const error = await listDeviceSessions().catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(HttpError);
    expect(error).toMatchObject({ status: 503, code: "auth_unavailable" });
  });

  it("reads a session that is not fresh as its own state, never as an empty list", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    listSessions.mockResolvedValueOnce(NOT_FRESH);

    await expect(readDeviceList()).resolves.toEqual({ state: "not_fresh" });

    expect(warn.mock.calls).toEqual([
      ["Neon Auth list-sessions failed", { status: 403, code: "feature_not_supported" }],
    ]);
    warn.mockRestore();
  });

  it.each([
    ["an error result", { data: null, error: { status: 500, message: "down" } }],
    ["another 403", { data: null, error: { status: 403, message: "Invalid origin" } }],
  ])("reads %s as unavailable", async (_name, result) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    listSessions.mockResolvedValueOnce(result);

    await expect(readDeviceList()).resolves.toEqual({ state: "unavailable" });
    warn.mockRestore();
  });

  it("reads a throwing call as unavailable", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    listSessions.mockRejectedValueOnce(new Error("socket"));

    await expect(readDeviceList()).resolves.toEqual({ state: "unavailable" });
    warn.mockRestore();
  });

  it("reads a good answer as the loaded list", async () => {
    await expect(readDeviceList()).resolves.toMatchObject({
      state: "loaded",
      devices: [{ id: "s2" }, { id: "s1" }],
    });
  });

  it("refuses to revoke from a session that is not fresh with a 403 that says what to do", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    listSessions.mockResolvedValueOnce(NOT_FRESH);

    await expect(revokeDeviceSession("s1")).rejects.toMatchObject({
      status: 403,
      code: "session_not_fresh",
      message: expect.stringContaining("sign in again"),
    });

    expect(revokeSession).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

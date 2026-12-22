import { unstable_rethrow } from "next/navigation";

import { ACCOUNT_COPY } from "@/constants/account/copy";
import { neonAuth } from "@/lib/auth/neon-auth";
import { neonData } from "@/lib/auth/neon-result";
import { HttpError } from "@/lib/http/http-error";
import type { DeviceList, DeviceSession } from "@/types/account/account";

/**
 * The caller's sessions, tokens included. Neon Auth lists them only for a session younger than
 * its `freshAge` (one day by default). `@neon/auth` 0.8.2 drops Better Auth's `SESSION_NOT_FRESH`
 * code (the result reads `feature_not_supported`), so the 403 and its message are what tell it
 * apart: that one is a 403 the user can act on, every other error stays 503.
 */
async function ownSessions() {
  const result = await neonAuth().listSessions();
  if (result.error) {
    const { status, code, message } = result.error;
    console.warn("Neon Auth list-sessions failed", { status, code });
    if (status === 403 && /not fresh/i.test(message ?? "")) {
      throw new HttpError(403, "session_not_fresh", ACCOUNT_COPY.devices.notFresh);
    }
  }
  return neonData(result);
}

/**
 * The caller's sessions from Neon Auth, newest first, display fields only: the token each one
 * carries never leaves this file (DB-21). Neon Auth reads the caller from the request cookie.
 */
export async function listDeviceSessions(): Promise<DeviceSession[]> {
  const sessions = await ownSessions();
  return sessions
    .map((session) => ({
      id: session.id,
      userAgent: session.userAgent ?? null,
      // `new Date` because the JSON transport may hand back strings where the type says Date.
      createdAt: new Date(session.createdAt).toISOString(),
      expiresAt: new Date(session.expiresAt).toISOString(),
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** The account page's devices section: a failed list is a state of it, never an empty list. */
export async function readDeviceList(): Promise<DeviceList> {
  try {
    return { state: "loaded", devices: await listDeviceSessions() };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof HttpError && error.code === "session_not_fresh") {
      return { state: "not_fresh" };
    }
    if (!(error instanceof HttpError)) {
      console.warn("Device list threw", error instanceof Error ? error.name : typeof error);
    }
    return { state: "unavailable" };
  }
}

/**
 * Ends one of the caller's sessions by id; false when the id is not in the caller's own
 * `listSessions()` (the route answers 404), so no other user's session can be named. Neon revokes
 * by token, which is looked up here and never exposed.
 */
export async function revokeDeviceSession(id: string): Promise<boolean> {
  const target = (await ownSessions()).find((session) => session.id === id);
  if (target === undefined) return false;
  neonData(await neonAuth().revokeSession({ token: target.token }));
  return true;
}

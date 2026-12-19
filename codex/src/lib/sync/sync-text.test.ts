import { describe, expect, it } from "vitest";
import { syncText } from "./sync-text";

const time = (ms: number) => `t${ms}`;

describe("syncText", () => {
  it("names the last sync time when idle", () => {
    expect(syncText({ state: "idle", lastSyncedAt: 5, message: null }, time)).toBe("Synced t5");
  });

  it("says so when nothing has synced yet", () => {
    expect(syncText({ state: "idle", lastSyncedAt: null, message: null }, time)).toBe(
      "Not synced yet",
    );
  });

  it("uses each other state's words", () => {
    expect(syncText({ state: "syncing", lastSyncedAt: 5, message: null }, time)).toBe("Syncing…");
    expect(syncText({ state: "needsSignIn", lastSyncedAt: null, message: "x" }, time)).toBe(
      "Sign in to sync",
    );
    expect(syncText({ state: "error", lastSyncedAt: 5, message: "x" }, time)).toBe("Sync failed");
  });
});

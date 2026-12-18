import { describe, expect, it } from "vitest";
import type { AuthStatus } from "@/types/auth";
import { opensLibrary } from "./opens-library";

const EMAIL = "ada@example.test";

describe("opensLibrary", () => {
  it.each<AuthStatus>([
    { state: "signed-in", email: EMAIL },
    { state: "offline", email: EMAIL },
  ])("opens for $state", (status) => {
    expect(opensLibrary(status)).toBe(true);
  });

  it.each<AuthStatus>([
    { state: "unconfigured" },
    { state: "checking" },
    { state: "signed-out", message: null },
    { state: "signing-in" },
    { state: "error", message: "x" },
  ])("stays closed for $state", (status) => {
    expect(opensLibrary(status)).toBe(false);
  });

  it("stays closed before the first status", () => {
    expect(opensLibrary(null)).toBe(false);
  });
});

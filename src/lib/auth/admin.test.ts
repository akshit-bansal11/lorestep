import { afterEach, describe, expect, it, vi } from "vitest";

import { isAdmin } from "@/lib/auth/admin";

const OWNER = { email: "owner@example.com", emailVerified: true };

describe("isAdmin", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("allows a listed, verified email whatever its case or spacing", () => {
    vi.stubEnv("ADMIN_EMAILS", "other@example.com,  Owner@Example.com ");
    expect(isAdmin(OWNER)).toBe(true);
    expect(isAdmin({ ...OWNER, email: " OWNER@example.com " })).toBe(true);
  });

  it("denies an unverified or unlisted email and no user at all", () => {
    vi.stubEnv("ADMIN_EMAILS", "owner@example.com");
    expect(isAdmin({ ...OWNER, emailVerified: false })).toBe(false);
    expect(isAdmin({ email: "owner@example.com" })).toBe(false);
    expect(isAdmin({ ...OWNER, email: "visitor@example.com" })).toBe(false);
    expect(isAdmin(null)).toBe(false);
  });

  it("allows nobody when the variable is unset or empty", () => {
    vi.stubEnv("ADMIN_EMAILS", undefined);
    expect(isAdmin(OWNER)).toBe(false);
    vi.stubEnv("ADMIN_EMAILS", " , ");
    expect(isAdmin(OWNER)).toBe(false);
    expect(isAdmin({ ...OWNER, email: "" })).toBe(false);
  });
});

import { describe, expect, it } from "vitest";

import { requestCreateSchema } from "@/schemas/requests/request";

const VALID = { kind: "feature", message: "Add a dark mode, please.", path: "/games/witcher" };

const accepts = (change: object) => requestCreateSchema.safeParse({ ...VALID, ...change }).success;

describe("requestCreateSchema", () => {
  it("trims the message before measuring it", () => {
    expect(requestCreateSchema.parse({ ...VALID, message: "  0123456789  " }).message).toBe(
      "0123456789",
    );
    expect(accepts({ message: `  short${" ".repeat(20)}` })).toBe(false);
  });

  it("caps the message at 10 to 2000 characters", () => {
    expect(accepts({ message: "x".repeat(2000) })).toBe(true);
    expect(accepts({ message: "x".repeat(2001) })).toBe(false);
    expect(accepts({ message: "x".repeat(9) })).toBe(false);
    expect(accepts({ message: "0123456789\u0000" })).toBe(false);
  });

  it("counts characters as Postgres does, not UTF-16 units", () => {
    expect(accepts({ message: "😀".repeat(9) })).toBe(false);
    expect(accepts({ message: "😀".repeat(2000) })).toBe(true);
  });

  it("accepts only a same-site path", () => {
    expect(accepts({ path: "/" })).toBe(true);
    for (const path of [
      "https://evil.test/",
      "//evil.test",
      "/\\evil.test",
      "games",
      "/a?b=1",
      `/${"a".repeat(200)}`,
    ]) {
      expect(accepts({ path }), path).toBe(false);
    }
  });

  it("rejects an unknown kind or field", () => {
    expect(accepts({ kind: "bug" })).toBe(false);
    expect(accepts({ status: "done" })).toBe(false);
    expect(accepts({ userId: "someone" })).toBe(false);
  });
});

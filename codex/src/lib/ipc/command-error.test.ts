import { describe, expect, it } from "vitest";
import { messageOf } from "./command-error";

describe("messageOf", () => {
  it("reads message from an error object", () => {
    expect(messageOf({ code: "x", message: "Launch failed" })).toBe("Launch failed");
  });

  it("returns a plain string as is", () => {
    expect(messageOf("boom")).toBe("boom");
  });

  it("falls back for null", () => {
    expect(messageOf(null)).toBe("Something failed. Try again.");
  });
});

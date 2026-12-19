import { describe, expect, it } from "vitest";
import { isHandoffPlatform } from "./is-handoff-platform";

describe("isHandoffPlatform", () => {
  it("accepts the stores with install and uninstall hand-offs", () => {
    expect(isHandoffPlatform("steam")).toBe(true);
    expect(isHandoffPlatform("epic")).toBe(true);
    expect(isHandoffPlatform("gog")).toBe(true);
  });

  it("rejects stores without a hand-off and hand-added games", () => {
    expect(isHandoffPlatform("ubisoft")).toBe(false);
    expect(isHandoffPlatform("xbox")).toBe(false);
    expect(isHandoffPlatform("custom")).toBe(false);
  });
});

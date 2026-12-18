import { describe, expect, it } from "vitest";
import { type KeyInput, type ShortcutAction, shortcutAction } from "./shortcuts";

function makeKey(overrides: Partial<KeyInput> = {}): KeyInput {
  return {
    key: "1",
    ctrlKey: true,
    shiftKey: false,
    altKey: false,
    metaKey: false,
    ...overrides,
  };
}

describe("shortcutAction", () => {
  it.each<{ name: string; input: Partial<KeyInput>; expected: ShortcutAction }>([
    { name: "Ctrl+1 selects tiles layout", input: { key: "1" }, expected: "layout-tiles" },
    { name: "Ctrl+2 selects table layout", input: { key: "2" }, expected: "layout-table" },
    { name: "Ctrl+= enlarges tiles", input: { key: "=" }, expected: "tile-larger" },
    { name: "Ctrl++ enlarges tiles", input: { key: "+", shiftKey: true }, expected: "tile-larger" },
    { name: "Ctrl+- shrinks tiles", input: { key: "-" }, expected: "tile-smaller" },
    { name: "Ctrl+_ shrinks tiles", input: { key: "_", shiftKey: true }, expected: "tile-smaller" },
    { name: "Ctrl+n opens new folder", input: { key: "n" }, expected: "new-folder" },
    {
      name: "Ctrl+N opens new folder when Shift is absent",
      input: { key: "N" },
      expected: "new-folder",
    },
  ])("$name", ({ input, expected }) => {
    expect(shortcutAction(makeKey(input))).toBe(expected);
  });

  it.each<{ name: string; input: Partial<KeyInput> }>([
    { name: "returns null without Ctrl", input: { key: "1", ctrlKey: false } },
    { name: "returns null when Alt is held", input: { key: "1", altKey: true } },
    { name: "returns null when Meta is held", input: { key: "1", metaKey: true } },
    { name: "returns null for Ctrl+Shift+N", input: { key: "N", shiftKey: true } },
    { name: "returns null for Ctrl+Shift+n", input: { key: "n", shiftKey: true } },
    { name: "returns null for unbound Ctrl+3", input: { key: "3" } },
  ])("$name", ({ input }) => {
    expect(shortcutAction(makeKey(input))).toBeNull();
  });
});

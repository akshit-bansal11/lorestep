import { describe, expect, it } from "vitest";
import type { Folder } from "@/types/folders";
import type { View } from "@/types/library";
import { decodeView, encodeView, resolveView } from "./view";

function makeFolder(overrides: Partial<Folder> = {}): Folder {
  return {
    id: 1,
    parentId: null,
    name: "Playing now",
    position: 1,
    ...overrides,
  };
}

const VALID_VIEWS: readonly View[] = [
  { kind: "smart", id: "all" },
  { kind: "smart", id: "installed" },
  { kind: "smart", id: "hidden" },
  { kind: "smart", id: "steam" },
  { kind: "smart", id: "epic" },
  { kind: "smart", id: "gog" },
  { kind: "folder", id: 1 },
  { kind: "folder", id: 12 },
];

describe("encodeView, decodeView, and resolveView", () => {
  it("encodes smart and folder views", () => {
    expect(encodeView({ kind: "smart", id: "all" })).toBe("all");
    expect(encodeView({ kind: "folder", id: 12 })).toBe("folder:12");
  });

  it.each(VALID_VIEWS)("round-trips %j", (view) => {
    expect(decodeView(encodeView(view))).toEqual(view);
  });

  it.each([
    "folder:0",
    "folder:01",
    "folder:-1",
    "folder:1.5",
    "folder:",
    "folder:1234567890123456",
    "x",
    "",
  ])("decodeView rejects %j", (raw) => {
    expect(decodeView(raw)).toBeNull();
  });

  it("resolveView keeps a smart view unchanged", () => {
    const view: View = { kind: "smart", id: "hidden" };
    expect(resolveView(view, [])).toBe(view);
  });

  it("resolveView keeps a folder view when the folder exists", () => {
    const view: View = { kind: "folder", id: 7 };
    const folders = [makeFolder({ id: 7, name: "Co-op" })];
    expect(resolveView(view, folders)).toBe(view);
  });

  it("resolveView falls back to all when the folder is missing", () => {
    const folders = [makeFolder({ id: 1 })];
    expect(resolveView({ kind: "folder", id: 99 }, folders)).toEqual({
      kind: "smart",
      id: "all",
    });
  });
});

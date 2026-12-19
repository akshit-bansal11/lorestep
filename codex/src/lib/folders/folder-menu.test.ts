import { describe, expect, it, vi } from "vitest";
import { folderMenu } from "./folder-menu";

describe("folderMenu", () => {
  it("opens each toolbar action from its item", () => {
    const open = vi.fn();
    for (const item of folderMenu(open)) {
      if (item.kind === "item") item.run?.();
    }
    expect(open.mock.calls.map(([mode]) => mode)).toEqual(["new", "rename", "move", "delete"]);
  });
});

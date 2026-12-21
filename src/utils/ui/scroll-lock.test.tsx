import { describe, expect, it } from "vitest";
import { lockScroll } from "@/utils/ui/scroll-lock";

describe("lockScroll", () => {
  it("hides page overflow until the last lock is released, once each", () => {
    const first = lockScroll();
    const second = lockScroll();
    expect(document.documentElement.style.overflow).toBe("hidden");
    first();
    first();
    expect(document.documentElement.style.overflow).toBe("hidden");
    second();
    expect(document.documentElement.style.overflow).toBe("");
  });
});

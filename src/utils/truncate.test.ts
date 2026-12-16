import { describe, expect, it } from "vitest";

import { truncate } from "@/utils/truncate";

describe("truncate", () => {
  it("leaves text at or under the cap unchanged", () => {
    expect(truncate("abc", 3)).toBe("abc");
    expect(truncate("", 3)).toBe("");
  });

  it("cuts plain text to the cap", () => {
    expect(truncate("abcdef", 4)).toBe("abcd");
  });

  it("drops a surrogate pair the cut would split", () => {
    // "ab😀" is 4 UTF-16 units; a cut at 3 would keep only the high half of the emoji.
    expect(truncate("ab😀", 3)).toBe("ab");
    expect(truncate("ab😀c", 4)).toBe("ab😀");
  });

  it("never leaves an unpaired surrogate", () => {
    const out = truncate("😀".repeat(10), 7);
    expect(out).toBe("😀".repeat(3));
  });
});

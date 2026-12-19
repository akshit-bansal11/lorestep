import { describe, expect, it } from "vitest";

import { SYNC_LIMITS } from "@/constants/sync/sync";
import { parseGameKeys } from "@/utils/sync/parse-game-keys";

describe("parseGameKeys", () => {
  it("parses keys and keeps the colons of an Epic id", () => {
    expect(parseGameKeys("steam:620,epic:ns:item:app")).toEqual([
      { platform: "steam", platformId: "620" },
      { platform: "epic", platformId: "ns:item:app" },
    ]);
  });

  it("omits a key that does not parse instead of failing the call", () => {
    expect(parseGameKeys("steam:620,nope:1,steam:,bad")).toEqual([
      { platform: "steam", platformId: "620" },
    ]);
    expect(parseGameKeys("bad,worse")).toEqual([]);
  });

  it("answers 400 for no keys and for more than 50", () => {
    for (const raw of [null, ""]) {
      expect(() => parseGameKeys(raw)).toThrowError(expect.objectContaining({ status: 400 }));
    }
    const many = Array.from({ length: SYNC_LIMITS.gameKeysMax + 1 }, (_, i) => `steam:${i}`);
    expect(() => parseGameKeys(many.join(","))).toThrowError(
      expect.objectContaining({ status: 400 }),
    );
    expect(parseGameKeys(many.slice(0, SYNC_LIMITS.gameKeysMax).join(","))).toHaveLength(50);
  });
});

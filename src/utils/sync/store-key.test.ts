import { describe, expect, it } from "vitest";

import { SYNC_LIMITS } from "@/constants/sync/sync";
import { parseStoreKey, storeKey } from "@/utils/sync/store-key";

describe("storeKey", () => {
  it("formats platform and id separated by a colon", () => {
    expect(storeKey({ platform: "steam", platformId: "620" })).toBe("steam:620");
    expect(storeKey({ platform: "epic", platformId: "ns:item:app" })).toBe("epic:ns:item:app");
  });
});

describe("parseStoreKey", () => {
  it("parses valid game platform keys", () => {
    expect(parseStoreKey("steam:620")).toEqual({ platform: "steam", platformId: "620" });
    expect(parseStoreKey("gog:1207658924")).toEqual({
      platform: "gog",
      platformId: "1207658924",
    });
    expect(parseStoreKey("custom:my_game-1")).toEqual({
      platform: "custom",
      platformId: "my_game-1",
    });
  });

  it("splits only on the first colon for ids containing colons", () => {
    expect(parseStoreKey("epic:fn:4fe75bbc5a674f4f9b356b5c90567da5:Fortnite")).toEqual({
      platform: "epic",
      platformId: "fn:4fe75bbc5a674f4f9b356b5c90567da5:Fortnite",
    });
  });

  it("accepts Amazon product ids and Xbox AUMIDs", () => {
    const amazon = "amzn1.adg.product.4fe75bbc-5a67-4f4f-9b35-6b5c90567da5";
    const xbox = "Example.Game_8wekyb3d8bbwe!App";
    expect(parseStoreKey(`amazon:${amazon}`)).toEqual({ platform: "amazon", platformId: amazon });
    expect(parseStoreKey(`xbox:${xbox}`)).toEqual({ platform: "xbox", platformId: xbox });
  });

  it("rejects missing colon, unknown platforms, empty ids, and invalid characters", () => {
    expect(parseStoreKey("steam620")).toBeNull();
    expect(parseStoreKey(":620")).toBeNull();
    expect(parseStoreKey("steam:")).toBeNull();
    expect(parseStoreKey("netflix:123")).toBeNull();
    expect(parseStoreKey("steam:620/extra")).toBeNull();
    expect(parseStoreKey("steam:620 621")).toBeNull();
    expect(parseStoreKey("Steam:620")).toBeNull();
  });

  it("enforces SYNC_LIMITS.platformId on the id segment", () => {
    const exact = "a".repeat(SYNC_LIMITS.platformId);
    const tooLong = "a".repeat(SYNC_LIMITS.platformId + 1);

    expect(parseStoreKey(`steam:${exact}`)).toEqual({ platform: "steam", platformId: exact });
    expect(parseStoreKey(`steam:${tooLong}`)).toBeNull();
  });
});

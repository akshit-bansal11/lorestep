import { describe, expect, it } from "vitest";
import { SYNOPSIS_MAX } from "@/constants/titles/titles";
import { SYNOPSIS_MAX } from "@/constants/titles/titles";
import orderIds from "@/data/order-ids.json";
import orderPosters from "@/data/order-posters.json";
import orderSynopses from "@/data/order-synopses.json";
import screen from "@/data/screen.json";

describe("screen.json", () => {
  it("has exactly one marvel and one dc franchise and none of the retired ones", () => {
    const ids = screen.map((franchise) => franchise.id);

    expect(ids.filter((id) => id === "marvel")).toHaveLength(1);
    expect(ids.filter((id) => id === "dc")).toHaveLength(1);
    for (const retired of ["mcu", "marvel-chronology", "dceu", "dcu"]) {
      expect(ids).not.toContain(retired);
    }
  });

  it("gives every entry a unique id, a continuity, a counted story order and a clean order", () => {
    for (const franchise of screen) {
      const ids = new Set<string>();
      const perContinuity = new Map<string, number>();
      franchise.entries.forEach((entry, index) => {
        expect(ids.has(entry.id), `${franchise.id}/${entry.id} is duplicated`).toBe(false);
        ids.add(entry.id);
        expect(entry.order).toBe(index);
        expect(entry.continuity).not.toBe("");
        const seen = (perContinuity.get(entry.continuity) ?? 0) + 1;
        perContinuity.set(entry.continuity, seen);
        expect(entry.storyOrder, `${franchise.id}/${entry.id}`).toBe(seen);
        expect([true, false, null]).toContain(entry.recommended);
      });
    }
  });

  it("only uses a group that the franchise declares", () => {
    for (const franchise of screen) {
      const groups = new Set(franchise.groups.map((group) => group.id));
      for (const entry of franchise.entries) {
        if (entry.group !== null) expect(groups.has(entry.group)).toBe(true);
      }
    }
  });

  it("keeps every poster id pointing at an entry that exists", () => {
    const keys = new Set(
      screen.flatMap((franchise) => franchise.entries.map((e) => `${franchise.id}/${e.id}`)),
    );

    for (const key of Object.keys(orderIds.screen)) {
      expect(keys.has(key), `${key} has no entry`).toBe(true);
    }
  });
});

describe("order-posters.json", () => {
  it("has a URL, or null for none at the provider, for every id in order-ids.json", () => {
    const keys = [
      ...Object.values(orderIds.screen).map(({ id, kind }) => `tmdb:${kind}:${id}`),
      ...Object.values(orderIds.games).map((id) => `igdb:${id}`),
    ];

    expect(keys.filter((key) => !(key in orderPosters))).toEqual([]);
  });
});

describe("order-synopses.json", () => {
  it("stores no synopsis over the limit, and no empty one", () => {
    const texts: string[] = Object.values(orderSynopses);

    expect(texts.filter((text) => text === "" || text.length > SYNOPSIS_MAX)).toEqual([]);
  });
});

describe("order-synopses.json", () => {
  it("stores no synopsis over the limit, and no empty one", () => {
    const texts: string[] = Object.values(orderSynopses);

    expect(texts.filter((text) => text === "" || text.length > SYNOPSIS_MAX)).toEqual([]);
  });
});

describe("combined orders", () => {
  it("puts The Fantastic Four: First Steps in the MCU, before Avengers: Doomsday", () => {
    const marvel = screen.find((franchise) => franchise.id === "marvel");
    const names = marvel?.entries.map((entry) => entry.name) ?? [];
    const steps = marvel?.entries.find((entry) => entry.name === "The Fantastic Four: First Steps");

    expect(steps?.continuity).toBe("mcu");
    expect(names.indexOf("The Fantastic Four: First Steps")).toBeLessThan(
      names.indexOf("Avengers: Doomsday"),
    );
  });

  it("lists Eyes of Wakanda in the MCU view", () => {
    const marvel = screen.find((franchise) => franchise.id === "marvel");
    const wakanda = marvel?.entries.find((entry) => entry.id === "eyes-of-wakanda");

    expect(wakanda?.continuity).toBe("mcu");
  });
});

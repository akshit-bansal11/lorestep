import { describe, expect, it } from "vitest";

import { ALT_TITLES_MAX } from "@/constants/log/duplicates";
import {
  mapIgdbAltTitles,
  mapMalAltTitles,
  mapTmdbAltTitles,
} from "@/lib/metadata/alt-titles/map-alt-titles";

describe("mapTmdbAltTitles", () => {
  it("keeps listed countries from titles/results and drops non-listed countries", () => {
    const result = mapTmdbAltTitles(
      {
        titles: [
          { iso_3166_1: "US", title: "Dune: Part One" },
          { iso_3166_1: "ZZ", title: "Ignored Country Title" },
        ],
        results: [
          { iso_3166_1: "JP", title: "デューン" },
          { iso_3166_1: "XX", title: "Also Ignored" },
        ],
      },
      {},
    );

    expect(result).toEqual(["Dune: Part One", "デューン"]);
  });

  it("splits zh translations by region and filters other languages", () => {
    const result = mapTmdbAltTitles(
      {},
      {
        translations: [
          { iso_639_1: "zh", iso_3166_1: "CN", data: { title: "沙丘" } },
          { iso_639_1: "zh", iso_3166_1: "TW", data: { name: "沙丘魔堡" } },
          { iso_639_1: "zh", iso_3166_1: "HK", data: { title: "Should Drop HK" } },
          { iso_639_1: "ko", iso_3166_1: "KR", data: { title: "", name: "듄" } },
          { iso_639_1: "tlh", iso_3166_1: "US", data: { title: "Klingon Drop" } },
        ],
      },
    );

    expect(result).toEqual(["沙丘", "沙丘魔堡", "듄"]);
  });

  it("trims, drops blanks, dedupes ignoring case, and caps at ALT_TITLES_MAX", () => {
    const extra = Array.from({ length: ALT_TITLES_MAX + 15 }, (_, index) => ({
      iso_3166_1: "US",
      title: `Title ${index}`,
    }));

    const result = mapTmdbAltTitles(
      {
        titles: [
          { iso_3166_1: "US", title: "  Dune  " },
          { iso_3166_1: "GB", title: "dune" },
          { iso_3166_1: "US", title: "   " },
          ...extra,
        ],
      },
      {
        translations: [{ iso_639_1: "en", iso_3166_1: "US", data: { title: "DUNE" } }],
      },
    );

    expect(result[0]).toBe("Dune");
    expect(result.filter((title) => title.toLowerCase() === "dune")).toHaveLength(1);
    expect(result).toHaveLength(ALT_TITLES_MAX);
  });
});

describe("mapMalAltTitles", () => {
  it("returns [] when alt is undefined", () => {
    expect(mapMalAltTitles(undefined)).toEqual([]);
  });

  it("collects en, ja, and synonyms with trimming and case-insensitive dedupe", () => {
    const result = mapMalAltTitles({
      en: "Attack on Titan",
      ja: "進撃の巨人",
      synonyms: ["  attack on titan  ", "AoT", "Shingeki no Kyojin", ""],
    });

    expect(result).toEqual(["Attack on Titan", "進撃の巨人", "AoT", "Shingeki no Kyojin"]);
  });
});

describe("mapIgdbAltTitles", () => {
  it("extracts and dedupes alternative names capped at ALT_TITLES_MAX", () => {
    const many = Array.from({ length: ALT_TITLES_MAX + 5 }, (_, index) => ({
      name: `Alt ${index}`,
    }));

    const result = mapIgdbAltTitles([
      { alternative_names: [{ name: "  The Witcher 3  " }, { name: "the witcher 3" }] },
      {},
      { alternative_names: many },
    ]);

    expect(result[0]).toBe("The Witcher 3");
    expect(result).toHaveLength(ALT_TITLES_MAX);
  });
});

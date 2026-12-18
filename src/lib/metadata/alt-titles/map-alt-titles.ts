import {
  ALT_TITLE_COUNTRIES,
  ALT_TITLE_LANGS,
  ALT_TITLES_MAX,
} from "@/constants/log/duplicates";

export interface TmdbAltTitleEntry {
  iso_3166_1?: string;
  title?: string;
}

export interface TmdbAltTitlesResponse {
  titles?: readonly TmdbAltTitleEntry[];
  results?: readonly TmdbAltTitleEntry[];
}

export interface TmdbTranslationEntry {
  iso_639_1?: string;
  iso_3166_1?: string;
  data?: {
    title?: string;
    name?: string;
  };
}

export interface TmdbTranslationsResponse {
  translations?: readonly TmdbTranslationEntry[];
}

export interface MalAltTitles {
  en?: string;
  ja?: string;
  synonyms?: readonly string[];
}

export interface IgdbAltTitleRow {
  alternative_names?: readonly { name?: string }[];
}

const COUNTRY_SET = new Set<string>(ALT_TITLE_COUNTRIES);
const LANG_SET = new Set<string>(ALT_TITLE_LANGS);

function collectAltTitles(candidates: Iterable<string | undefined>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of candidates) {
    if (raw === undefined) continue;
    const trimmed = raw.trim();
    if (trimmed === "") continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
    if (out.length >= ALT_TITLES_MAX) break;
  }
  return out;
}

function translationLang(iso639: string | undefined, iso3166: string | undefined): string | null {
  if (!iso639) return null;
  if (iso639 === "zh") {
    if (iso3166 === "CN") return "zh-CN";
    if (iso3166 === "TW") return "zh-TW";
    return null;
  }
  return iso639;
}

/** Pure: TMDB alternative titles (filtered by country) and translations (filtered by language). */
export function mapTmdbAltTitles(
  alt: TmdbAltTitlesResponse,
  translations: TmdbTranslationsResponse,
): string[] {
  const collected: Array<string | undefined> = [];

  for (const item of [...(alt.titles ?? []), ...(alt.results ?? [])]) {
    if (item.iso_3166_1 !== undefined && COUNTRY_SET.has(item.iso_3166_1)) {
      collected.push(item.title);
    }
  }

  for (const entry of translations.translations ?? []) {
    const lang = translationLang(entry.iso_639_1, entry.iso_3166_1);
    if (lang !== null && LANG_SET.has(lang)) {
      collected.push(entry.data?.title, entry.data?.name);
    }
  }

  return collectAltTitles(collected);
}

/** Pure: MAL official API exposes only English, Japanese and synonyms. */
export function mapMalAltTitles(alt: MalAltTitles | undefined): string[] {
  if (alt === undefined) return [];
  return collectAltTitles([alt.en, alt.ja, ...(alt.synonyms ?? [])]);
}

/** Pure: IGDB alternative game names across returned rows. */
export function mapIgdbAltTitles(rows: readonly IgdbAltTitleRow[]): string[] {
  return collectAltTitles(
    rows.flatMap((row) => (row.alternative_names ?? []).map((item) => item.name)),
  );
}

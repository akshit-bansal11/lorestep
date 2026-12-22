// Pure and import-free on purpose: scripts/match-order-ids.mjs loads this file directly through
// Node's type stripping, so it must use erasable syntax only (no enums, no path aliases).

export type MatchKind = "movie" | "tv" | "game";

export interface MatchTarget {
  name: string;
  year: number | null;
  /** The kind the dataset implies; null when it does not say (animated, special, OVA). */
  kind: MatchKind | null;
  /** Other names to try, e.g. the title with its franchise prefixed. */
  aliases?: readonly string[];
  /**
   * Years the record may predate `year`. A season row (2023) belongs to a show that began earlier
   * (2021); a film or a game gets 0, so "The Defenders" 2017 never matches the 1961 series.
   */
  span?: number;
}

export interface MatchCandidate {
  id: number;
  kind: MatchKind;
  title: string;
  /** Original or alternative titles the provider lists. */
  altTitles: readonly string[];
  year: number | null;
  /** Lower wins a tie: the main release over a remaster, port or edition (games), the earlier search result (TMDB). Default 0. */
  priority?: number;
}

export type MatchResult =
  | { status: "match"; candidate: MatchCandidate; reason: string }
  | { status: "review"; candidate: MatchCandidate | null; reason: string }
  | { status: "none"; candidate: null; reason: string };

/** Years may differ by this much and still be the same title (regional and festival dates). */
export const YEAR_TOLERANCE = 1;

/** Token overlap at or above this, with a close year, is worth the owner's eye but never trusted. */
export const FUZZY_THRESHOLD = 0.8;

/** Most extra tokens a longer provider title may carry and still contain the dataset's title. */
export const CONTAINED_EXTRA_TOKENS = 5;

const ROMAN: Record<string, string> = {
  ii: "2",
  iii: "3",
  iv: "4",
  vi: "6",
  vii: "7",
  viii: "8",
  ix: "9",
  xi: "11",
  xii: "12",
  xiii: "13",
  xiv: "14",
  xv: "15",
  xvi: "16",
};

const WORD_NUMBER: Record<string, string> = {
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
};

export function normalizeTitle(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/^(the|a|an) /, "")
    .split(" ")
    .map((token) => ROMAN[token] ?? WORD_NUMBER[token] ?? token)
    .join(" ");
}

/** Show names as rows shorten them, where the provider's differs. */
const SHOW_NAMES: Record<string, string> = {
  "Legends of Tomorrow": "DC's Legends of Tomorrow",
};

/**
 * The show a row names. Episode rows are written "Episode (Show)" or, for The Flash, "Show:
 * Episode"; "Armageddon" is an arc of The Flash, not a show.
 */
function showOf(name: string, episode: boolean): string {
  const unarced = name.replace(/^(The Flash) \(Armageddon\)$/, "$1");
  if (!episode) return unarced;
  const show = /\(([^()]+)\)$/.exec(unarced)?.[1];
  if (show === undefined) return unarced.replace(/^(The Flash): .*$/, "$1");
  return SHOW_NAMES[show] ?? show;
}

/** A title minus a season, part, episode or year suffix, and whether it names a series. */
export function cleanTitle(name: string): { name: string; series: boolean; year: number | null } {
  let series = false;
  let episode = false;
  let year: number | null = null;
  const stripped = name
    .replace(/\s*\((?:Season|Series|Part|Volume|Vol\.?|Ep)\b[^)]*\)\s*$/i, (suffix) => {
      series = true;
      episode = /\bEp\b/i.test(suffix);
      return "";
    })
    .replace(/\s*\((\d{4})\)\s*$/, (_all, digits: string) => {
      year = Number.parseInt(digits, 10);
      return "";
    })
    .trim();
  const cleaned = showOf(stripped, episode);
  return { name: cleaned === "" ? name : cleaned, series, year };
}

/** The part after the first colon or dash, when it is long enough to identify a title alone. */
export function subtitleOf(name: string): string | null {
  const [, ...rest] = name.split(/\s*[:–—]\s+|\s+-\s+/);
  const subtitle = rest.join(" ").trim();
  return normalizeTitle(subtitle).split(" ").length >= 2 ? subtitle : null;
}

function tokenOverlap(left: string, right: string): number {
  const a = new Set(left.split(" ").filter(Boolean));
  const b = new Set(right.split(" ").filter(Boolean));
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const token of a) if (b.has(token)) shared += 1;
  return shared / (a.size + b.size - shared);
}

/** All of `wanted`'s tokens sit in `key`, which adds few words and no new number. */
function contains(key: string, wanted: string): boolean {
  const have = new Set(key.split(" "));
  const need = wanted.split(" ");
  if (!need.every((token) => have.has(token))) return false;
  const extra = key.split(" ").filter((token) => !need.includes(token));
  return extra.length <= CONTAINED_EXTRA_TOKENS && !extra.some((token) => /\d/.test(token));
}

function yearGap(target: MatchTarget, candidate: MatchCandidate): number | null {
  if (target.year === null || candidate.year === null) return null;
  const earlier = target.year - candidate.year;
  if (target.span !== undefined && earlier >= -YEAR_TOLERANCE && earlier <= target.span) return 0;
  return Math.abs(earlier);
}

const nameKeys = (candidate: MatchCandidate) =>
  [candidate.title, ...candidate.altTitles].map(normalizeTitle).filter((key) => key !== "");

function targetKeys(target: MatchTarget): string[] {
  const names = [target.name, ...(target.aliases ?? [])];
  const subtitles = names.flatMap((name) => subtitleOf(name) ?? []);
  return [...new Set([...names, ...subtitles].map(normalizeTitle).filter((key) => key !== ""))];
}

interface Scored {
  candidate: MatchCandidate;
  exact: boolean;
  contained: boolean;
  overlap: number;
  gap: number | null;
}

function score(target: MatchTarget, candidate: MatchCandidate): Scored {
  const wanted = targetKeys(target);
  const keys = nameKeys(candidate);
  return {
    candidate,
    exact: keys.some((key) => wanted.includes(key)),
    contained: keys.some((key) => wanted.some((name) => name !== key && contains(key, name))),
    overlap: Math.max(0, ...keys.flatMap((key) => wanted.map((name) => tokenOverlap(name, key)))),
    gap: yearGap(target, candidate),
  };
}

const yearOk = (gap: number | null) => gap === null || gap <= YEAR_TOLERANCE;
const rank = (item: Scored) => item.candidate.priority ?? 0;
const distance = (item: Scored) => item.gap ?? YEAR_TOLERANCE + 1;

/** The single best of several equally named records: main release first, then closest year. */
function pickOne(items: readonly Scored[]): Scored | null {
  const bestRank = Math.min(...items.map(rank));
  const ranked = items.filter((item) => rank(item) === bestRank);
  const bestGap = Math.min(...ranked.map(distance));
  const closest = ranked.filter((item) => distance(item) === bestGap);
  return closest.length === 1 && closest[0] !== undefined ? closest[0] : null;
}

/**
 * Picks the provider record for one title, or says why it could not.
 *
 * - match: the normalised name is identical (title, alternative, or the dataset's own subtitle) and
 *   the year is within one, or the dataset has no year, and one record wins by main release then
 *   closest year. Failing that, a record whose longer title contains the dataset's name (no new
 *   number, year known and within one) when it is the only one.
 * - review: a name match with a distant or (when the dataset has one) missing provider year, equally good records, or a close name with a close
 *   year. A person decides these; the id is never written.
 * - none: nothing resembles the title.
 *
 * Kind: when the dataset names one, other kinds are dropped. When it does not, movie and tv
 * records compete and a tie between kinds goes to review.
 */
export function classifyMatch(
  target: MatchTarget,
  candidates: readonly MatchCandidate[],
): MatchResult {
  const pool =
    target.kind === null ? candidates : candidates.filter((item) => item.kind === target.kind);
  const scored = pool.map((item) => score(target, item));

  // A record with no year, for a row that has one, is usually a stub or a namesake: never sure.
  const sure = scored.filter(
    (item) =>
      item.exact && yearOk(item.gap) && (target.year === null || item.candidate.year !== null),
  );
  if (sure.length > 0) {
    const one = pickOne(sure);
    if (one !== null) {
      return {
        status: "match",
        candidate: one.candidate,
        reason: sure.length === 1 ? "name and year agree" : "best of several",
      };
    }
    return {
      status: "review",
      candidate: sure[0]?.candidate ?? null,
      reason: `${sure.length} records share the name and year`,
    };
  }

  const within = scored.filter((item) => item.contained && item.gap !== null && yearOk(item.gap));
  if (within.length > 0) {
    const one = within.length === 1 ? within[0] : pickOne(within);
    if (one !== null && one !== undefined) {
      return {
        status: "match",
        candidate: one.candidate,
        reason: "title contained in a longer one",
      };
    }
    return {
      status: "review",
      candidate: within[0]?.candidate ?? null,
      reason: `${within.length} longer titles contain the name`,
    };
  }

  const sameName = scored.find((item) => item.exact);
  if (sameName !== undefined) {
    return {
      status: "review",
      candidate: sameName.candidate,
      reason: `name agrees, years ${target.year ?? "?"} vs ${sameName.candidate.year ?? "?"}`,
    };
  }

  const close = scored
    .filter((item) => item.overlap >= FUZZY_THRESHOLD && yearOk(item.gap))
    .sort((left, right) => right.overlap - left.overlap)[0];
  if (close !== undefined) {
    return {
      status: "review",
      candidate: close.candidate,
      reason: `close name "${close.candidate.title}"`,
    };
  }

  return { status: "none", candidate: null, reason: "no candidate resembles the title" };
}

/** What a stored id was matched from, and what the provider says it is. */
export interface AuditRow {
  name: string;
  year: number | null;
  /** A season or episode row: its year is when it aired, not when the show began. */
  series: boolean;
  aliases?: readonly string[];
}

export interface AuditRecord {
  title: string;
  altTitles: readonly string[];
  year: number | null;
  poster: string | null;
}

/** Titles sharing at least this much of their tokens are not "very different". */
const ALIKE_OVERLAP = 0.5;

function alike(left: string, right: string): boolean {
  const [short, long] = [left, right]
    .map((key) => key.split(" "))
    .sort((a, b) => a.length - b.length);
  return (
    (short ?? []).every((token) => long?.includes(token)) ||
    tokenOverlap(left, right) >= ALIKE_OVERLAP
  );
}

/** Why a stored id deserves a second look; empty when nothing stands out. Never changes an id. */
export function auditRecord(row: AuditRow, record: AuditRecord): string[] {
  const why: string[] = [];
  if (record.year === null) why.push("no provider year");
  else if (row.year !== null) {
    if (row.series) {
      if (row.year < record.year) why.push(`aired ${row.year}, show began ${record.year}`);
    } else if (Math.abs(row.year - record.year) > YEAR_TOLERANCE) {
      why.push(`years ${row.year} vs ${record.year}`);
    }
  }
  const wanted = targetKeys({ name: row.name, year: row.year, kind: null, aliases: row.aliases });
  const keys = nameKeys({ ...record, id: 0, kind: "movie" });
  if (!keys.some((key) => wanted.some((name) => alike(name, key)))) why.push("different title");
  if (record.poster === null) why.push("no poster");
  return why;
}

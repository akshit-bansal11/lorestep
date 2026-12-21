// Pure and import-free on purpose: scripts/match-order-ids.mjs loads this file directly through
// Node's type stripping, so it must use erasable syntax only (no enums, no path aliases).

export type MatchKind = "movie" | "tv" | "game";

export interface MatchTarget {
  name: string;
  year: number | null;
  /** The kind the dataset implies; null when it does not say (animated, special, OVA). */
  kind: MatchKind | null;
}

export interface MatchCandidate {
  id: number;
  kind: MatchKind;
  title: string;
  /** Original or alternative titles the provider lists. */
  altTitles: readonly string[];
  year: number | null;
}

export type MatchResult =
  | { status: "match"; candidate: MatchCandidate; reason: string }
  | { status: "review"; candidate: MatchCandidate | null; reason: string }
  | { status: "none"; candidate: null; reason: string };

/** Years may differ by this much and still be the same title (regional and festival dates). */
export const YEAR_TOLERANCE = 1;

/** Token overlap at or above this, with a close year, is worth the owner's eye but never trusted. */
export const FUZZY_THRESHOLD = 0.8;

export function normalizeTitle(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/^(the|a|an) /, "");
}

function tokenOverlap(left: string, right: string): number {
  const a = new Set(left.split(" ").filter(Boolean));
  const b = new Set(right.split(" ").filter(Boolean));
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const token of a) if (b.has(token)) shared += 1;
  return shared / (a.size + b.size - shared);
}

function yearGap(target: MatchTarget, candidate: MatchCandidate): number | null {
  if (target.year === null || candidate.year === null) return null;
  return Math.abs(target.year - candidate.year);
}

const nameKeys = (candidate: MatchCandidate) =>
  [candidate.title, ...candidate.altTitles].map(normalizeTitle).filter((key) => key !== "");

interface Scored {
  candidate: MatchCandidate;
  exact: boolean;
  overlap: number;
  gap: number | null;
}

function score(target: MatchTarget, candidate: MatchCandidate): Scored {
  const wanted = normalizeTitle(target.name);
  const keys = nameKeys(candidate);
  return {
    candidate,
    exact: keys.includes(wanted),
    overlap: Math.max(0, ...keys.map((key) => tokenOverlap(wanted, key))),
    gap: yearGap(target, candidate),
  };
}

const yearOk = (gap: number | null) => gap === null || gap <= YEAR_TOLERANCE;

/**
 * Picks the provider record for one title, or says why it could not.
 *
 * - match: the normalised name is identical (title or alternative) and the year is within one,
 *   or either side has no year, and exactly one such record exists once the kind rules apply.
 * - review: a name match with a distant year, two equally good records, or a close name with a
 *   close year. A person decides these; the id is never written.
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

  const sure = scored.filter((item) => item.exact && yearOk(item.gap));
  if (sure.length === 1 && sure[0] !== undefined) {
    return { status: "match", candidate: sure[0].candidate, reason: "name and year agree" };
  }
  if (sure.length > 1) {
    const smallest = Math.min(...sure.map((item) => item.gap ?? YEAR_TOLERANCE + 1));
    const best = sure.filter((item) => (item.gap ?? YEAR_TOLERANCE + 1) === smallest);
    if (best.length === 1 && best[0] !== undefined && smallest <= YEAR_TOLERANCE) {
      return { status: "match", candidate: best[0].candidate, reason: "closest year of several" };
    }
    return {
      status: "review",
      candidate: sure[0]?.candidate ?? null,
      reason: `${sure.length} records share the name and year`,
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

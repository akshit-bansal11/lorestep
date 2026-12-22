// Pure and import-free on purpose: scripts/import-order-research.mjs loads this file directly
// through Node's type stripping, so it must use erasable syntax only (no enums, no path aliases).

export interface ResearchRow {
  continuity: string;
  title: string;
  type: string;
  season: number | null;
  episodes: string | null;
  year: number | null;
  chronologicalYear: string | null;
  storyOrder: number;
  recommended: boolean | null;
  impact: string | null;
  note?: string | null;
  sources: string[];
}

export interface ImportedEntry {
  id: string;
  order: number;
  group: string | null;
  kind: "title" | "marker";
  name: string;
  type: string | null;
  year: number | null;
  chronologicalYear: string | null;
  seasons: number | null;
  episodes: number | null;
  tag: string | null;
  note: string;
  continuity: string;
  storyOrder: number;
  recommended: boolean | null;
  impact: string | null;
  season?: number;
  episodeRange?: string;
}

export interface ImportedFranchise {
  id: string;
  entries: ImportedEntry[];
}

export interface SourceLine {
  franchise: string;
  name: string;
  continuity: string;
  sources: string[];
}

export interface ImportResult {
  added: number;
  merged: number;
  replaced: number;
  sources: SourceLine[];
}

const MARVEL = new Set([
  "mcu",
  "netflix",
  "abc",
  "hulu",
  "freeform",
  "sony",
  "fox",
  "marvel-other",
  "marvel-animation",
  "other-studios",
]);

const TYPE: Record<string, string> = {
  movie: "movie",
  series: "tv",
  special: "special",
  short: "special",
  "animated-movie": "animated",
  "animated-series": "animated",
};

export function franchiseOf(continuity: string): string {
  return MARVEL.has(continuity) ? "marvel" : "dc";
}

/** "Daredevil (Season 2, Ep 1-4)": the name pattern the existing rows already use. */
export function rowName(row: Pick<ResearchRow, "title" | "season" | "episodes">): string {
  if (row.season === null) return row.title;
  const range = row.episodes === null ? "" : `, Ep ${row.episodes}`;
  return `${row.title} (Season ${row.season}${range})`;
}

function normal(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function slug(text: string): string {
  return normal(text).replace(/ /g, "-");
}

/** A sortable year for placing a row: story year when given, else release year. BC counts negative. */
export function yearKey(entry: Pick<ImportedEntry, "chronologicalYear" | "year">): number {
  const story = entry.chronologicalYear;
  if (story !== null) {
    const found = /\d+/.exec(story);
    if (found !== null) return /BC|BBY/i.test(story) ? -Number(found[0]) : Number(found[0]);
  }
  return entry.year ?? Number.MAX_SAFE_INTEGER;
}

function renumber(entries: ImportedEntry[]): void {
  const seen = new Map<string, number>();
  entries.forEach((entry, index) => {
    entry.order = index;
    const next = (seen.get(entry.continuity) ?? 0) + 1;
    seen.set(entry.continuity, next);
    entry.storyOrder = next;
  });
}

/**
 * Folds research rows into the franchises, in place. A row matching an existing name only fills
 * `recommended` and `impact`; a row that splits a season replaces the whole-season row it
 * divides; anything else is inserted before the first row set later in story time.
 * ponytail: placement is by year only, so same-year rows land in research order; refine by hand.
 */
export function importResearch(
  franchises: ImportedFranchise[],
  rows: readonly ResearchRow[],
): ImportResult {
  const result: ImportResult = { added: 0, merged: 0, replaced: 0, sources: [] };
  const fresh: Record<string, ImportedEntry[]> = {};

  for (const row of rows) {
    const franchise = franchises.find((item) => item.id === franchiseOf(row.continuity));
    if (franchise === undefined) continue;

    const name = rowName(row);
    const existing = franchise.entries.find((entry) => normal(entry.name) === normal(name));
    result.sources.push({
      franchise: franchise.id,
      name,
      continuity: row.continuity,
      sources: row.sources,
    });

    if (existing !== undefined) {
      if (row.recommended !== null) existing.recommended = row.recommended;
      if (row.impact !== null) existing.impact = row.impact;
      result.merged += 1;
      continue;
    }

    if (row.season !== null && row.episodes !== null) {
      const whole = normal(rowName({ ...row, episodes: null }));
      const at = franchise.entries.findIndex((entry) => normal(entry.name) === whole);
      if (at !== -1) {
        franchise.entries.splice(at, 1);
        result.replaced += 1;
      }
    }

    const taken = new Set([...franchise.entries, ...(fresh[franchise.id] ?? [])].map((e) => e.id));
    const base = slug(name);
    let id = base;
    for (let n = 2; taken.has(id); n += 1) id = `${base}-${n}`;

    const entry: ImportedEntry = {
      id,
      order: 0,
      group: null,
      kind: "title",
      name,
      type: TYPE[row.type] ?? null,
      year: row.year,
      chronologicalYear: row.chronologicalYear,
      seasons: null,
      episodes: null,
      tag: null,
      note: row.note ?? "",
      continuity: row.continuity,
      storyOrder: row.storyOrder,
      recommended: row.recommended,
      impact: row.impact,
    };
    if (row.season !== null) entry.season = row.season;
    if (row.episodes !== null) entry.episodeRange = row.episodes;
    fresh[franchise.id] = [...(fresh[franchise.id] ?? []), entry];
    result.added += 1;
  }

  for (const franchise of franchises) {
    const added = (fresh[franchise.id] ?? []).sort(
      (left, right) =>
        yearKey(left) - yearKey(right) ||
        left.continuity.localeCompare(right.continuity) ||
        left.storyOrder - right.storyOrder,
    );
    for (const entry of added) {
      const at = franchise.entries.findIndex((other) => yearKey(other) > yearKey(entry));
      if (at === -1) franchise.entries.push(entry);
      else franchise.entries.splice(at, 0, entry);
    }
    renumber(franchise.entries);
  }

  return result;
}

/** Markdown for docs/order-sources.md: one bullet per row, the source links after it. */
export function renderSources(lines: readonly SourceLine[]): string {
  const out = [
    "# Order sources",
    "",
    "Where each researched row came from. Generated by `scripts/import-order-research.mjs`.",
    "",
  ];
  for (const line of [...lines].sort((a, b) => a.franchise.localeCompare(b.franchise))) {
    const links = line.sources.length === 0 ? "no source given" : line.sources.join(", ");
    out.push(`- ${line.franchise} / ${line.continuity}: ${line.name}: ${links}`);
  }
  return `${out.join("\n")}\n`;
}

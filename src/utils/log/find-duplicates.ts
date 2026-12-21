import { SIMILARITY_MIN } from "@/constants/log/duplicates";
import type {
  DuplicateCandidate,
  DuplicateMatch,
  DuplicateReason,
  ExistingEntry,
} from "@/types/log/duplicate";
import { normTitle } from "@/utils/log/norm-title";
import { sameNumerals, similarity } from "@/utils/log/title-similarity";

const RULE_RANK: Record<DuplicateReason, number> = {
  "game-id": 0,
  ext: 1,
  title: 2,
  "alt-title": 3,
  similar: 4,
  adoptable: 5,
};

function isGameIdMatch(candidate: DuplicateCandidate, entry: ExistingEntry): boolean {
  return (
    candidate.kind === "game" &&
    candidate.gameId !== null &&
    candidate.gameId !== "" &&
    entry.kind === "game" &&
    entry.gameId === candidate.gameId
  );
}

function isAdoptableEntry(entry: ExistingEntry, norm: string, candidateNorm: string): boolean {
  return (
    entry.kind === "game" && entry.gameId === null && candidateNorm !== "" && norm === candidateNorm
  );
}

function buildAltNorms(altTitles: readonly string[]): Set<string> {
  const norms = new Set<string>();
  for (const alt of altTitles) {
    const norm = normTitle(alt);
    if (norm !== "") norms.add(norm);
  }
  return norms;
}

function matchEntry(
  candidate: DuplicateCandidate,
  candidateNorm: string,
  altNorms: ReadonlySet<string>,
  canAdopt: boolean,
  entry: ExistingEntry,
): DuplicateReason | null {
  if (isGameIdMatch(candidate, entry)) return "game-id";
  if (
    candidate.ext !== null &&
    entry.extSource === candidate.ext.source &&
    entry.extId === candidate.ext.id
  ) {
    return "ext";
  }
  if (entry.kind !== candidate.kind) return null;

  const entryNorm = normTitle(entry.title);
  if (canAdopt && isAdoptableEntry(entry, entryNorm, candidateNorm)) return "adoptable";
  if (candidateNorm !== "" && entryNorm === candidateNorm) return "title";
  if (entryNorm !== "" && altNorms.has(entryNorm)) return "alt-title";
  if (
    candidateNorm !== "" &&
    entryNorm !== "" &&
    sameNumerals(candidate.title, entry.title) &&
    similarity(candidate.title, entry.title) >= SIMILARITY_MIN
  ) {
    return "similar";
  }
  return null;
}

/** Find existing entries that match the candidate, one reason per entry, sorted by rule then title. */
export function findDuplicates(
  candidate: DuplicateCandidate,
  existing: readonly ExistingEntry[],
): DuplicateMatch[] {
  if (existing.length === 0) return [];

  const candidateNorm = normTitle(candidate.title);
  const altNorms = buildAltNorms(candidate.altTitles);

  let canAdopt = false;
  if (candidate.kind === "game" && candidate.gameId !== null && candidate.gameId !== "") {
    let hasGameId = false;
    let adoptableCount = 0;
    for (const entry of existing) {
      if (isGameIdMatch(candidate, entry)) {
        hasGameId = true;
        break;
      }
      if (isAdoptableEntry(entry, normTitle(entry.title), candidateNorm)) {
        adoptableCount += 1;
      }
    }
    canAdopt = !hasGameId && adoptableCount === 1;
  }

  const matches: DuplicateMatch[] = [];
  for (const entry of existing) {
    const reason = matchEntry(candidate, candidateNorm, altNorms, canAdopt, entry);
    if (reason !== null) {
      matches.push({
        id: entry.id,
        title: entry.title,
        kind: entry.kind,
        reason,
        ...(entry.archived === true ? { archived: true } : {}),
      });
    }
  }

  return matches.sort(
    (a, b) => RULE_RANK[a.reason] - RULE_RANK[b.reason] || a.title.localeCompare(b.title),
  );
}

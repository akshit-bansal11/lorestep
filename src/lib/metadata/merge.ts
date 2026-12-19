import { PEOPLE_MAX } from "@/constants/metadata/metadata";
import type { MediaKind, MetadataResult } from "@/types/metadata/metadata";
import type { MetadataPerson } from "@/types/metadata/person";

const isPositive = (value?: number | null) =>
  typeof value === "number" && Number.isFinite(value) && value > 0;

/** Fields a movie or series should carry that this metadata lacks (the UI offers to fill them). */
export function getMissingFields(data: MetadataResult, kind: MediaKind): string[] {
  const missing: string[] = [];
  if (!data.title?.trim()) missing.push("title");
  if (data.type !== kind) missing.push("type");
  if (!data.description?.trim()) missing.push("description");
  if (!data.year?.trim()) missing.push("year");
  if (typeof data.rating !== "number") missing.push("rating");
  if (!data.genresThemes?.length) missing.push("genresThemes");
  if (kind === "movie" && !isPositive(data.lengthMinutes)) missing.push("lengthMinutes");
  if (kind === "series" && !isPositive(data.episodeCount)) missing.push("episodeCount");
  return missing;
}

const union = <T>(a?: T[], b?: T[]) => [...new Set([...(a ?? []), ...(b ?? [])])];

const unionText = (a?: string[], b?: string[]): string[] => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of [...(a ?? []), ...(b ?? [])]) {
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
};

const mergePeople = (a?: MetadataPerson[], b?: MetadataPerson[]): MetadataPerson[] => {
  const out: MetadataPerson[] = [];
  const indexByKey = new Map<string, number>();
  for (const person of [...(a ?? []), ...(b ?? [])]) {
    const key = `${person.name.toLowerCase()}|${person.role.toLowerCase()}`;
    const existingIndex = indexByKey.get(key);
    if (existingIndex === undefined) {
      indexByKey.set(key, out.length);
      out.push(person);
      continue;
    }
    const existing = out[existingIndex];
    if (existing && existing.image === null && person.image !== null) {
      out[existingIndex] = { ...existing, image: person.image };
    }
  }
  return out.slice(0, PEOPLE_MAX);
};

/** Prefer `primary`, fill its gaps from `secondary`; longer description and higher rating win. */
export function mergeMetadata(
  primary: MetadataResult | null,
  secondary: MetadataResult | null,
): MetadataResult | null {
  if (primary === null || secondary === null) return primary ?? secondary;

  const primaryText = primary.description ?? "";
  const secondaryText = secondary.description ?? "";
  const ratings = [primary.rating, secondary.rating].filter(
    (value): value is number => typeof value === "number",
  );
  const genres = unionText(primary.genres, secondary.genres);
  const themes = unionText(primary.themes, secondary.themes);

  return {
    title: primary.title || secondary.title,
    description: primaryText.length >= secondaryText.length ? primaryText : secondaryText,
    year: primary.year || secondary.year,
    type: primary.type ?? secondary.type,
    image: primary.image ?? secondary.image,
    rating: ratings.length > 0 ? Math.max(...ratings) : null,
    tmdbRating: primary.tmdbRating ?? secondary.tmdbRating ?? null,
    imdbRating: primary.imdbRating ?? secondary.imdbRating ?? null,
    lengthMinutes: primary.lengthMinutes ?? secondary.lengthMinutes ?? null,
    episodeCount: primary.episodeCount ?? secondary.episodeCount ?? null,
    chapterCount: primary.chapterCount ?? secondary.chapterCount ?? null,
    genresThemes: unionText(unionText(primary.genresThemes, secondary.genresThemes), [
      ...genres,
      ...themes,
    ]),
    genres,
    themes,
    genreIds: union(primary.genreIds, secondary.genreIds),
    cast: union(primary.cast, secondary.cast).slice(0, 10),
    people: mergePeople(primary.people, secondary.people),
    director: primary.director || secondary.director || null,
    producer: primary.producer || secondary.producer || null,
  };
}

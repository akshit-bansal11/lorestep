// No runtime imports: scripts/match-order-ids.mjs loads this file through Node's type stripping.
import type { RowSynopses, SynopsisPart } from "@/types/titles/title";

/** A named episode, "Invasion! (Arrow) (Season 5, Ep 8)": a second bracket before the number. */
const NAMED_EPISODE = /\([^()]*\) \(Season (\d+), Ep (\d+)\)$/;
const SEASON = /\bSeason (\d+)\b/;

/** Plain one-line text of at most `max` characters, cut at a sentence or word end. Null if none. */
export function toSynopsis(text: string | null | undefined, max: number): string | null {
  const plain = (text ?? "").replace(/\s+/g, " ").trim();
  if (plain === "") return null;
  if (plain.length <= max) return plain;
  const sentence = /^.*[.!?](?=\s)/.exec(plain.slice(0, max - 1))?.[0];
  if (sentence !== undefined && sentence.length >= max / 2) return `${sentence} …`;
  const space = plain.lastIndexOf(" ", max - 1);
  const words = plain.slice(0, space > 0 ? space : max - 1);
  return `${words.replace(/[.,;:–—-]+$/, "")}…`;
}

function seasonOf(part: SynopsisPart): number | null {
  const named = SEASON.exec(part.name)?.[1];
  return part.season ?? (named === undefined ? null : Number(named));
}

/**
 * The stored keys that can describe one row, best first. `ref` is the title's ref key and `parts`
 * the entries the row stands for: several when episodes were merged into it.
 */
export function synopsisKeys(ref: string, parts: readonly SynopsisPart[]): string[] {
  if (!ref.startsWith("tmdb:tv:")) return [ref];
  const [first] = parts;
  const season = first === undefined ? null : seasonOf(first);
  if (season === null || parts.some((part) => seasonOf(part) !== season)) return [ref];
  const seasonKey = `${ref}:s${season}`;
  const episode = parts.length === 1 ? NAMED_EPISODE.exec(first?.name ?? "")?.[2] : undefined;
  return episode === undefined ? [seasonKey, ref] : [`${seasonKey}e${episode}`, seasonKey, ref];
}

/** The first stored text among `keys`; empty when the provider had none. */
export function pickSynopsis(stored: RowSynopses, keys: readonly string[]): string {
  return keys.map((key) => stored[key]).find((text) => text !== undefined) ?? "";
}

/** A screen row's identity: its own id plus the parts merged into it. */
export function rowKey(id: string, absorbed: readonly string[] = []): string {
  return [id, ...absorbed].join("+");
}

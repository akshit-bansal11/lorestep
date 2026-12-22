/** A title in a provider's own id space. TMDB ids repeat between movies and series, so the kind travels with it. */
export type TitleRef =
  | { source: "tmdb"; kind: "movie" | "tv"; id: number }
  | { source: "igdb"; id: number };

export interface TitleCast {
  name: string;
  /** The character for a film or series, the company role for a game. */
  role: string;
  image: string | null;
}

export interface TitleDetails {
  title: string;
  poster: string | null;
  synopsis: string;
  /** IGDB's short story text. Null for films and series. */
  storyline: string | null;
  /** Release year as the provider gives it. */
  year: string | null;
  cast: TitleCast[];
}

/** Provider ids matched once by scripts/match-order-ids.mjs. Absent means not matched. */
export interface OrderIds {
  /** Keyed by `franchiseId/entryId`. */
  /** `kind` is "movie" or "tv"; typed as string because a JSON import widens it. */
  screen: Record<string, { id: number; kind: string }>;
  /** Keyed by game id. */
  games: Record<string, number>;
}

/** What a timeline row hands the title card: local facts, plus the provider ref when one exists. */
export interface TitleCardInfo {
  title: string;
  year: number | null;
  /** In-universe year, from the data. Never filled from a provider. */
  storyYear: string | null;
  note: string;
  /** Set only while the title is not out, so its year reads "Due". */
  unreleased?: true;
  ref: TitleRef | null;
}

/** One timeline row's title card inputs and its poster, when the page could resolve one. */
export interface TitleRowCard {
  info: TitleCardInfo;
  poster: string | null;
}

/** The two card inputs the page cannot derive in the browser. */
export interface TitleRowMedia {
  ref: TitleRef | null;
  poster: string | null;
}

/** Written row lines, by story key or by row key. */
export type RowStories = Readonly<Record<string, string>>;

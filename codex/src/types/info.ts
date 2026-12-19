/** Mirrors `codex_core::info::InfoRatings`. Scores are as Lorestep sends them. */
export interface InfoRatings {
  critic: number | null;
  user: number | null;
  source: string | null;
}

/** Mirrors `codex_core::info::InfoRequirements`. */
export interface InfoRequirements {
  minimum: string | null;
  recommended: string | null;
}

/** Mirrors `codex_core::info::GameInfo`. */
export interface GameInfo {
  igdbId: number | null;
  summary: string | null;
  genres: string[];
  themes: string[];
  ratings: InfoRatings;
  requirements: InfoRequirements | null;
  updatedAt: string | null;
}

/** Mirrors `codex_core::info::GamePrice`; amounts are in major units of `currency`. */
export interface GamePrice {
  currency: string;
  current: number | null;
  regular: number | null;
  historicLow: number | null;
  releasePrice: number | null;
  url: string | null;
  updatedAt: string | null;
}

/** One game's price from `get_game_prices`; `price` is null until known or when there is none. */
export interface PriceEntry {
  id: number;
  price: GamePrice | null;
}

/** The estimated value of the priced games, in the currency most of them share. */
export interface AccountValueTotal {
  currency: string;
  total: number;
  /** Games counted in `total`. */
  priced: number;
}

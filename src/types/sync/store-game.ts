import type { GAME_PLATFORMS } from "@/constants/sync/game-platforms";

export type GamePlatform = (typeof GAME_PLATFORMS)[number];

export interface StoreKey {
  platform: GamePlatform;
  platformId: string;
}

export interface StoreGame {
  igdbId: number;
  title: string;
}

export interface CodexGameRatings {
  critic?: number;
  user?: number;
  source: string;
}

export interface CodexGameRequirements {
  minimum?: string;
  recommended?: string;
}

export interface CodexGameInfo {
  key: string;
  igdbId: number;
  summary: string;
  genres: string[];
  themes: string[];
  ratings: CodexGameRatings;
  requirements?: CodexGameRequirements;
  updatedAt: string;
}

export interface CodexGamePrice {
  key: string;
  currency: string;
  current?: number;
  regular?: number;
  historicLow?: number;
  releasePrice?: number;
  url?: string;
  updatedAt: string;
}

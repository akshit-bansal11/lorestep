import type { Game } from "@/types/library";

/** One image to try for the detail pane hero; `blurred` marks a cover standing in for a hero. */
export interface HeroSource {
  url: string;
  blurred: boolean;
}

export interface CoverImageProps {
  game: Game;
}

export interface CoverPlaceholderProps {
  title: string;
}

export interface PaneHeroProps {
  game: Game;
}

/** Turns the path of a cover file into a URL the page can load. */
export type AssetUrl = (path: string, rev: number | null) => string;

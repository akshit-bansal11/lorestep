import type { ReactNode } from "react";
import type { Game } from "@/types/library";

export interface AboutSectionProps {
  game: Game;
}

export interface PriceSectionProps {
  game: Game;
}

export interface AccountValueProps {
  /** Every game in the library; the ones with a known current price are counted. */
  games: Game[];
}

export interface InfoRowProps {
  label: string;
  children: ReactNode;
}

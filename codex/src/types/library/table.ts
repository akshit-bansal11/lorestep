import type { KeyboardEvent } from "react";
import type { Game } from "@/types/library";
import type { SortColumn, SortState } from "@/types/library/browse";

export interface GameTableProps {
  games: Game[];
  selectedId: number | null;
  sort: SortState;
  onSort: (column: SortColumn) => void;
  onSelect: (id: number) => void;
  onPlay: (id: number) => void;
}

export interface SortHeaderProps {
  column: SortColumn;
  sort: SortState;
  onSort: (column: SortColumn) => void;
}

export interface GameRowProps {
  game: Game;
  index: number;
  selected: boolean;
  tabbable: boolean;
  onSelect: (id: number) => void;
  onPlay: (id: number) => void;
  onKeyDown: (event: KeyboardEvent<HTMLElement>, index: number) => void;
}

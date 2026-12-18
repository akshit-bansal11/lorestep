import type { CSSProperties, KeyboardEvent, ReactNode, RefObject } from "react";
import type { LaunchState } from "@/hooks/library/library-reducer";
import type { IconName } from "@/types/common/icon";
import type { Game, Platform } from "@/types/library";

export type EmptyKind =
  | "loading"
  | "scanning"
  | "empty"
  | "view-empty"
  | "folder-empty"
  | "no-match"
  | "failed";

export type GridStyle = CSSProperties & { [property: `--${string}`]: string };

export interface NavItemProps {
  label: string;
  count: number;
  icon?: IconName;
  selected: boolean;
  onSelect: () => void;
}

export interface StoreErrorRowProps {
  platform: Platform;
  error: string;
  onRetry: () => void;
}

export interface SearchBoxProps {
  value: string;
  count: number;
  inputRef: RefObject<HTMLInputElement | null>;
  onChange: (value: string) => void;
  onArrowDown: () => void;
}

export interface ViewHeaderProps {
  title: string;
  count: number;
  total: number;
}

export interface EmptyStateProps {
  kind: EmptyKind;
  query: string;
  message: string;
  onClearSearch: () => void;
}

export interface DetailPaneProps {
  game: Game;
  launch: LaunchState;
  onPlay: (id: number) => void;
  onClose: () => void;
  /** A failed action from somewhere without its own error slot, such as a context menu. */
  error: string;
  children: ReactNode;
}

export interface GameGridProps {
  games: Game[];
  selectedId: number | null;
  tileLevel: number;
  onTileLevelChange: (level: number) => void;
  onSelect: (id: number) => void;
  onPlay: (id: number) => void;
}

export interface GameTileProps {
  game: Game;
  index: number;
  count: number;
  top: number;
  left: number;
  selected: boolean;
  tabbable: boolean;
  onSelect: (id: number) => void;
  onPlay: (id: number) => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>, index: number) => void;
}

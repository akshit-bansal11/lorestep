import type { CSSProperties, KeyboardEvent, ReactNode, RefObject } from "react";
import type { LaunchState } from "@/hooks/library/library-reducer";
import type { Game, Platform, StoreStatus, ViewId } from "@/types/library";

export type EmptyKind =
  | "loading"
  | "scanning"
  | "empty"
  | "view-empty"
  | "folder-empty"
  | "no-match"
  | "failed";

export type GridStyle = CSSProperties & { [property: `--${string}`]: string };

export interface SidebarProps {
  view: ViewId;
  counts: Record<ViewId, number>;
  stores: StoreStatus[];
  onSelect: (view: ViewId) => void;
  onRetry: () => void;
}

export interface SidebarItemProps {
  label: string;
  count: number;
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

export interface ActionBarProps {
  game: Game | null;
  launch: LaunchState;
  onPlay: (id: number) => void;
  children?: ReactNode;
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

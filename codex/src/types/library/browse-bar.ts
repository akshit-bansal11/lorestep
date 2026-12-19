import type { ReactNode } from "react";
import type { Layout, SortState } from "@/types/library/browse";

export interface LayoutToggleProps {
  layout: Layout;
  onChange: (layout: Layout) => void;
}

export interface TileSizeSliderProps {
  level: number;
  onChange: (level: number) => void;
}

export interface CommandBarProps {
  title: string;
  count: number;
  total: number;
  search: ReactNode;
  children: ReactNode;
}

export interface SortSelectProps {
  sort: SortState;
  onChange: (sort: SortState) => void;
}

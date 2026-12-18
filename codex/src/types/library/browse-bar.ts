import type { Layout } from "@/types/library/browse";

export interface LayoutToggleProps {
  layout: Layout;
  onChange: (layout: Layout) => void;
}

export interface TileSizeSliderProps {
  level: number;
  onChange: (level: number) => void;
}

export interface BrowseBarProps {
  layout: Layout;
  tileLevel: number;
  onLayoutChange: (layout: Layout) => void;
  onTileLevelChange: (level: number) => void;
}

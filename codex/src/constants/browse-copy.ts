import type { SortColumn } from "@/types/library/browse";

export const LAYOUT_LEGEND = "Layout";
export const TILES_LABEL = "Tiles";
export const TABLE_LABEL = "Table";
export const TILE_SIZE_LABEL = "Tile size";

export const COLUMN_LABELS: Record<SortColumn, string> = {
  title: "Title",
  platform: "Platform",
  rating: "Your rating",
  size: "Size",
  installed: "Installed",
};

export const RATING_LABEL = "Your rating";
export const NOT_RATED = "Not rated";
export const HIDE_LABEL = "Archive";
export const UNHIDE_LABEL = "Unarchive";
export const UNDO_LABEL = "Undo";

export function hiddenNotice(title: string): string {
  return `Archived "${title}". Find it under Archived.`;
}
export const CHANGE_RATING_LABEL = "Change rating";

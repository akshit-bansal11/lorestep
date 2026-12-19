import { CAPTION_HEIGHT, COVER_RATIO, GRID_GAP, OVERSCAN_ROWS } from "@/constants/grid";

export interface GridLayout {
  columns: number;
  tileWidth: number;
  rowHeight: number;
  rows: number;
  totalHeight: number;
  count: number;
}

export interface GridRange {
  start: number;
  end: number;
}

export interface TilePosition {
  top: number;
  left: number;
}

export function computeLayout(viewportWidth: number, count: number, tileWidth: number): GridLayout {
  const safeCount = Math.max(0, Math.floor(count));
  const columns = Math.max(1, Math.floor((viewportWidth + GRID_GAP) / (tileWidth + GRID_GAP)));
  const rowHeight = tileWidth * COVER_RATIO + CAPTION_HEIGHT + GRID_GAP;
  const rows = safeCount === 0 ? 0 : Math.ceil(safeCount / columns);
  const totalHeight = rows === 0 ? 0 : rows * rowHeight - GRID_GAP;
  return { columns, tileWidth, rowHeight, rows, totalHeight, count: safeCount };
}

export function visibleRange(
  scrollTop: number,
  viewportHeight: number,
  layout: GridLayout,
): GridRange {
  if (layout.count <= 0 || layout.rows <= 0 || viewportHeight <= 0) {
    return { start: 0, end: 0 };
  }
  const firstRow = Math.floor(scrollTop / layout.rowHeight);
  const lastRow = Math.ceil((scrollTop + viewportHeight) / layout.rowHeight) - 1;
  const startRow = Math.max(0, firstRow - OVERSCAN_ROWS);
  const endRow = Math.min(layout.rows, lastRow + 1 + OVERSCAN_ROWS);
  const start = Math.min(layout.count, startRow * layout.columns);
  const end = Math.min(layout.count, endRow * layout.columns);
  return { start, end: Math.max(start, end) };
}

export function tilePosition(index: number, layout: GridLayout): TilePosition {
  const row = Math.floor(index / layout.columns);
  const column = index % layout.columns;
  return {
    top: row * layout.rowHeight,
    left: column * (layout.tileWidth + GRID_GAP),
  };
}

export function scrollTopToReveal(
  index: number,
  scrollTop: number,
  viewportHeight: number,
  layout: GridLayout,
): number {
  if (layout.count <= 0) return scrollTop;
  const clampedIndex = Math.min(Math.max(0, index), layout.count - 1);
  const row = Math.floor(clampedIndex / layout.columns);
  const rowTop = row * layout.rowHeight;
  const rowBottom = rowTop + (layout.rowHeight - GRID_GAP);
  if (rowTop < scrollTop) return rowTop;
  if (rowBottom > scrollTop + viewportHeight) return rowBottom - viewportHeight;
  return scrollTop;
}

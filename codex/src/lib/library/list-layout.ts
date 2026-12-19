import { OVERSCAN_ROWS, ROW_HEIGHT, TABLE_HEADER_HEIGHT } from "@/constants/grid";

export interface ListRange {
  start: number;
  end: number;
}

// Rows [start, end) to mount: the visible band plus overscan, clamped to [0, count].
export function listRange(scrollTop: number, viewportHeight: number, count: number): ListRange {
  if (count <= 0 || viewportHeight <= 0) return { start: 0, end: 0 };
  const first = Math.floor(Math.max(0, scrollTop - TABLE_HEADER_HEIGHT) / ROW_HEIGHT);
  const last = Math.ceil((scrollTop + viewportHeight - TABLE_HEADER_HEIGHT) / ROW_HEIGHT);
  const start = Math.min(count, Math.max(0, first - OVERSCAN_ROWS));
  const end = Math.min(count, Math.max(start, last + OVERSCAN_ROWS));
  return { start, end };
}

// The sticky header covers the top TABLE_HEADER_HEIGHT of the viewport (UI-07).
export function listScrollTopToReveal(
  index: number,
  scrollTop: number,
  viewportHeight: number,
): number {
  const rowTop = index * ROW_HEIGHT;
  const rowBottom = rowTop + ROW_HEIGHT + TABLE_HEADER_HEIGHT;
  if (rowTop < scrollTop) return rowTop;
  if (rowBottom > scrollTop + viewportHeight) return rowBottom - viewportHeight;
  return scrollTop;
}

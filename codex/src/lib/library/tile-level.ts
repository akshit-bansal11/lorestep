import {
  DEFAULT_TILE_LEVEL,
  TILE_LEVEL_MAX,
  TILE_LEVEL_MIN,
  TILE_MIN_WIDTH,
  TILE_STEP,
} from "@/constants/grid";

export function clampLevel(n: number): number {
  if (Number.isNaN(n)) return DEFAULT_TILE_LEVEL;
  return Math.min(TILE_LEVEL_MAX, Math.max(TILE_LEVEL_MIN, Math.round(n)));
}

export function tileWidthFor(level: number): number {
  return TILE_MIN_WIDTH + TILE_STEP * (clampLevel(level) - 1);
}

export function parseTileLevel(raw: string): number | null {
  if (!/^(10|[1-9])$/.test(raw)) return null;
  return Number(raw);
}

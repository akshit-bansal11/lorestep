import { useRef } from "react";
import { CAPTION_HEIGHT, GRID_GAP } from "@/constants/grid";
import { useCtrlWheel } from "@/hooks/library/use-ctrl-wheel";
import { useGridSize } from "@/hooks/library/use-grid-size";
import { useRovingNav } from "@/hooks/library/use-roving-nav";
import {
  computeLayout,
  scrollTopToReveal,
  tilePosition,
  visibleRange,
} from "@/lib/library/grid-layout";
import { clampLevel, tileWidthFor } from "@/lib/library/tile-level";
import type { GameGridProps, GridStyle } from "@/types/library/components";
import GameTile from "./GameTile";

export default function GameGrid({
  games,
  selectedId,
  tileLevel,
  onTileLevelChange,
  onSelect,
  onPlay,
}: GameGridProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const size = useGridSize(scrollRef);
  const tileWidth = tileWidthFor(tileLevel);

  const layout = computeLayout(size.width, games.length, tileWidth);
  const range = visibleRange(size.scrollTop, size.height, layout);
  const selectedIndex = games.findIndex((game) => game.id === selectedId);
  const indices = Array.from({ length: range.end - range.start }, (_, i) => range.start + i);
  if (selectedIndex >= 0 && selectedIndex < range.start) indices.unshift(selectedIndex);
  if (selectedIndex >= range.end) indices.push(selectedIndex);
  const tabIndex = selectedIndex >= 0 ? selectedIndex : indices[0];
  const pageRows = Math.max(1, Math.floor(size.height / layout.rowHeight));

  useCtrlWheel(scrollRef, (direction) => onTileLevelChange(clampLevel(tileLevel + direction)));
  const { onKeyDown } = useRovingNav({
    count: games.length,
    columns: layout.columns,
    pageRows,
    idAt: (index) => games[index]?.id ?? null,
    reveal: (index) => {
      if (scrollRef.current) {
        scrollRef.current.scrollTop = scrollTopToReveal(index, size.scrollTop, size.height, layout);
      }
    },
    onSelect,
    onPlay,
  });

  const style: GridStyle = {
    height: layout.totalHeight,
    "--tile-w": `${tileWidth}px`,
    "--grid-gap": `${GRID_GAP}px`,
    "--caption-h": `${CAPTION_HEIGHT}px`,
  };

  return (
    <div ref={scrollRef} className="grid-scroll">
      <ul aria-label="Games" className="grid-list" style={style}>
        {indices.map((index) => {
          const game = games[index];
          if (!game) return null;
          const { top, left } = tilePosition(index, layout);
          return (
            <GameTile
              key={game.id}
              game={game}
              index={index}
              count={games.length}
              top={top}
              left={left}
              selected={index === selectedIndex}
              tabbable={index === tabIndex}
              onSelect={onSelect}
              onPlay={onPlay}
              onKeyDown={onKeyDown}
            />
          );
        })}
      </ul>
    </div>
  );
}

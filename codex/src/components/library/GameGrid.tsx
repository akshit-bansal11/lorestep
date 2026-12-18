import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { CAPTION_HEIGHT, GRID_GAP, TILE_WIDTH } from "@/constants/grid";
import { useGridSize } from "@/hooks/library/use-grid-size";
import {
  computeLayout,
  scrollTopToReveal,
  tilePosition,
  visibleRange,
} from "@/lib/library/grid-layout";
import { nextIndex } from "@/lib/library/grid-nav";
import { tileId } from "@/lib/library/tile-id";
import type { GameGridProps, GridStyle } from "@/types/library/components";
import GameTile from "./GameTile";

export default function GameGrid({ games, selectedId, onSelect, onPlay }: GameGridProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const size = useGridSize(scrollRef);
  const [focusTarget, setFocusTarget] = useState<{ id: number } | null>(null);

  const layout = computeLayout(size.width, games.length);
  const range = visibleRange(size.scrollTop, size.height, layout);
  const selectedIndex = games.findIndex((game) => game.id === selectedId);
  const indices = Array.from({ length: range.end - range.start }, (_, i) => range.start + i);
  if (selectedIndex >= 0 && selectedIndex < range.start) indices.unshift(selectedIndex);
  if (selectedIndex >= range.end) indices.push(selectedIndex);
  const tabIndex = selectedIndex >= 0 ? selectedIndex : indices[0];
  const pageRows = Math.max(1, Math.floor(size.height / layout.rowHeight));

  useEffect(() => {
    if (!focusTarget) return;
    document.getElementById(tileId(focusTarget.id))?.focus({ preventScroll: true });
  }, [focusTarget]);

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const current = games[index];
    if (!current) return;
    if (event.key === "Enter") {
      event.preventDefault();
      onPlay(current.id);
      return;
    }
    const target = nextIndex(event.key, index, layout.columns, pageRows, games.length);
    const next = target === null ? undefined : games[target];
    if (target === null || !next) return;
    event.preventDefault();
    onSelect(next.id);
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollTopToReveal(target, size.scrollTop, size.height, layout);
    }
    setFocusTarget({ id: next.id });
  }

  const style: GridStyle = {
    height: layout.totalHeight,
    "--tile-w": `${TILE_WIDTH}px`,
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
              onKeyDown={handleKeyDown}
            />
          );
        })}
      </ul>
    </div>
  );
}

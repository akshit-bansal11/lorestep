import { useRef } from "react";
import { ROW_HEIGHT, TABLE_HEADER_HEIGHT } from "@/constants/grid";
import { useGridSize } from "@/hooks/library/use-grid-size";
import { useRovingNav } from "@/hooks/library/use-roving-nav";
import { listRange, listScrollTopToReveal } from "@/lib/library/list-layout";
import type { GridStyle } from "@/types/library/components";
import type { GameTableProps } from "@/types/library/table";
import GameRow from "./GameRow";
import SortHeader from "./SortHeader";

const COLUMNS = ["title", "platform", "rating", "size", "installed"] as const;

export default function GameTable({
  games,
  selectedId,
  sort,
  onSort,
  onSelect,
  onPlay,
}: GameTableProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const size = useGridSize(scrollRef);
  const { start, end } = listRange(size.scrollTop, size.height, games.length);
  const selectedIndex = games.findIndex((game) => game.id === selectedId);
  const before = selectedIndex >= 0 && selectedIndex < start;
  const after = selectedIndex >= end;
  const indices = Array.from({ length: end - start }, (_, i) => start + i);
  if (before) indices.unshift(selectedIndex);
  if (after) indices.push(selectedIndex);
  const tabIndex = selectedIndex >= 0 ? selectedIndex : indices[0];
  const pageRows = Math.max(1, Math.floor((size.height - TABLE_HEADER_HEIGHT) / ROW_HEIGHT));

  const { onKeyDown } = useRovingNav({
    count: games.length,
    columns: 1,
    pageRows,
    ignoreKeys: ["ArrowLeft", "ArrowRight"],
    idAt: (index) => games[index]?.id ?? null,
    reveal: (index) => {
      if (scrollRef.current) {
        scrollRef.current.scrollTop = listScrollTopToReveal(index, size.scrollTop, size.height);
      }
    },
    onSelect,
    onPlay,
  });

  const style: GridStyle = { "--row-h": `${ROW_HEIGHT}px`, "--head-h": `${TABLE_HEADER_HEIGHT}px` };
  const topSpace = (start - (before ? 1 : 0)) * ROW_HEIGHT;
  const bottomSpace = (games.length - end - (after ? 1 : 0)) * ROW_HEIGHT;
  const spacerAt = (position: number) => indices.findIndex((index) => index >= position);
  const splitAt = before ? 1 : 0;
  void spacerAt;

  return (
    <div ref={scrollRef} className="table-scroll">
      <table className="game-table" aria-label="Games" aria-rowcount={games.length + 1} style={style}>
        <thead>
          <tr aria-rowindex={1}>
            {COLUMNS.map((column) => (
              <SortHeader key={column} column={column} sort={sort} onSort={onSort} />
            ))}
          </tr>
        </thead>
        <tbody>
          {indices.slice(0, splitAt).map((index) => renderRow(index))}
          <tr aria-hidden="true">
            <td colSpan={COLUMNS.length} style={{ height: topSpace }} />
          </tr>
          {indices.slice(splitAt, indices.length - (after ? 1 : 0)).map((index) => renderRow(index))}
          <tr aria-hidden="true">
            <td colSpan={COLUMNS.length} style={{ height: bottomSpace }} />
          </tr>
          {after ? renderRow(selectedIndex) : null}
        </tbody>
      </table>
    </div>
  );

  function renderRow(index: number) {
    const game = games[index];
    if (!game) return null;
    return (
      <GameRow
        key={game.id}
        game={game}
        index={index}
        selected={index === selectedIndex}
        tabbable={index === tabIndex}
        onSelect={onSelect}
        onPlay={onPlay}
        onKeyDown={onKeyDown}
      />
    );
  }
}

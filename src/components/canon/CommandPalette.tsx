"use client";

import { type KeyboardEvent, useId, useState } from "react";
import type { Franchise } from "@/types/canon/canon";
import type { SearchHit } from "@/types/canon/search";
import { searchHits } from "@/utils/canon/search-hits";
import { cn } from "@/utils/cn";

const LIMIT = 12;

interface CommandPaletteProps {
  franchises: readonly Franchise[];
  onPick: (hit: SearchHit) => void;
}

/** The body of the jump-to palette. The dialog around it is a ModalDialog; Escape is the dialog's. */
export default function CommandPalette({ franchises, onPick }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const listId = useId();
  const countId = useId();

  const hits = searchHits(query, franchises, LIMIT);
  const active = Math.min(cursor, Math.max(hits.length - 1, 0));
  const current = hits[active];
  const optionId = (index: number) => `${listId}-${index}`;

  const move = (delta: number) => {
    if (hits.length === 0) return;
    setCursor((at) => (at + delta + hits.length) % hits.length);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      move(1);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      move(-1);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (current !== undefined) onPick(current);
    }
  };

  return (
    <div className="-m-5 flex flex-col overflow-hidden">
      <input
        aria-activedescendant={current === undefined ? undefined : optionId(active)}
        aria-controls={listId}
        aria-describedby={countId}
        aria-expanded={hits.length > 0}
        aria-label="Search franchises and games"
        className="h-12 w-full border-line border-b bg-transparent px-4 text-[14px] text-ink outline-offset-[-2px] placeholder:text-faint"
        onChange={(event) => {
          setQuery(event.target.value);
          setCursor(0);
        }}
        onKeyDown={onKeyDown}
        placeholder="Jump to a franchise or game…"
        role="combobox"
        type="text"
        value={query}
      />

      <ul className="max-h-80 overflow-y-auto p-1.5" id={listId} role="listbox">
        {hits.length === 0 ? (
          <li className="px-3 py-6 text-center text-[12px] text-faint" role="presentation">
            {query.trim() === "" ? "Start typing a series or game title." : "Nothing matches."}
          </li>
        ) : (
          hits.map((hit, index) => (
            <li key={`${hit.kind}-${hit.id}`} role="presentation">
              <button
                aria-selected={index === active}
                className={cn(
                  "flex w-full items-baseline gap-2 rounded-control px-2.5 py-2 text-left",
                  "transition-colors duration-[90ms] ease-out motion-reduce:transition-none",
                  index === active ? "bg-accent-soft text-ink" : "text-muted hover:bg-surface",
                )}
                id={optionId(index)}
                onClick={() => onPick(hit)}
                onMouseEnter={() => setCursor(index)}
                role="option"
                tabIndex={-1}
                type="button"
              >
                <span className="w-14 shrink-0 text-[9px] text-faint uppercase tracking-[0.12em]">
                  {hit.kind === "franchise" ? "Series" : "Game"}
                </span>
                <span className="flex-1 truncate text-[13px] text-ink">{hit.label}</span>
                <span className="shrink-0 text-[10px] text-faint tabular-nums">{hit.sub}</span>
              </button>
            </li>
          ))
        )}
      </ul>

      <p
        aria-live="polite"
        className="border-line border-t px-3 py-1.5 text-[10px] text-faint"
        id={countId}
      >
        {hits.length === 0 ? "No matches" : `${hits.length} matches`} · ↑↓ to move · Enter to open ·
        Esc to close
      </p>
    </div>
  );
}

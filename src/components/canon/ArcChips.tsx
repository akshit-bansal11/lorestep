"use client";

import type { Arc } from "@/types/canon/canon";
import { cn } from "@/utils/cn";

interface ArcChipsProps {
  arcs: readonly Arc[];
  activeId: string;
  countFor: (arcId: string) => number;
  /** Every game in the franchise, including any that belong to no storyline. */
  total: number;
  onSelect: (arcId: string) => void;
}

export default function ArcChips({ arcs, activeId, countFor, total, onSelect }: ArcChipsProps) {
  const chip = (id: string, label: string, count: number) => {
    const active = activeId === id;
    return (
      <button
        aria-pressed={active}
        className={cn(
          "group flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1",
          "text-[11px] transition-[color,background-color,transform] duration-[160ms] ease-out",
          "active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100",
          active ? "bg-accent text-accent-ink" : "bg-raise text-muted hover:bg-line hover:text-ink",
        )}
        key={id}
        onClick={() => onSelect(id)}
        type="button"
      >
        {label}
        <span className={cn("text-[10px] tabular-nums", active ? "" : "text-faint")}>{count}</span>
      </button>
    );
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="pr-1 text-[10px] text-faint uppercase tracking-[0.14em]">Storylines</span>
      {chip("", "All", total)}
      {arcs.map((arc) => chip(arc.id, arc.name, countFor(arc.id)))}
    </div>
  );
}

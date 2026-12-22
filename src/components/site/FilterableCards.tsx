"use client";

import { Children, useId, useState } from "react";
import { CARD_GRID_CLASS, FILTER_INPUT_CLASS } from "@/constants/canon/ui";
import type { FilterableCardsProps } from "@/types/site/filterable-cards";
import { matchesName } from "@/utils/site/matches-name";

export default function FilterableCards({ names, label, children }: FilterableCardsProps) {
  const [query, setQuery] = useState("");
  const inputId = useId();
  const shown = Children.toArray(children).filter((_, index) =>
    matchesName(names[index] ?? "", query),
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label className="text-[14px] text-muted" htmlFor={inputId}>
          {label}
        </label>
        <input
          autoComplete="off"
          className={FILTER_INPUT_CLASS}
          id={inputId}
          onChange={(event) => setQuery(event.target.value)}
          type="search"
          value={query}
        />
        <p className="text-[13px] text-faint tabular-nums" role="status">
          Showing {shown.length} of {names.length}
        </p>
      </div>
      {shown.length === 0 ? (
        <p className="text-[16px] text-muted">
          No franchise name matches “{query.trim()}”. Clear the field to see them all.
        </p>
      ) : (
        <ul className={CARD_GRID_CLASS}>{shown}</ul>
      )}
    </div>
  );
}

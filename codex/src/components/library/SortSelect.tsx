import type { ReactElement } from "react";
import { SORT_LABEL, SORT_OPTIONS } from "@/constants/sort-options";
import { sortFromKey, sortKey } from "@/lib/library/sort-key";
import type { SortSelectProps } from "@/types/library/browse-bar";

export default function SortSelect({ sort, onChange }: SortSelectProps): ReactElement {
  return (
    <label className="command-field">
      <span className="command-field-label">{SORT_LABEL}</span>
      <select
        className="command-select"
        value={sortKey(sort)}
        onChange={(event) => {
          const next = sortFromKey(event.target.value);
          if (next) onChange(next);
        }}
      >
        {SORT_OPTIONS.map((option) => (
          <option key={sortKey(option.sort)} value={sortKey(option.sort)}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

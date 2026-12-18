import { COLUMN_LABELS } from "@/constants/browse-copy";
import type { SortHeaderProps } from "@/types/library/table";

export default function SortHeader({ column, sort, onSort }: SortHeaderProps) {
  const active = sort.column === column;
  const ariaSort = active ? (sort.direction === "asc" ? "ascending" : "descending") : "none";
  return (
    <th scope="col" className={`col-${column}`} aria-sort={ariaSort}>
      <button type="button" className="sort-button" onClick={() => onSort(column)}>
        {COLUMN_LABELS[column]}
        <svg className="sort-glyph" viewBox="0 0 10 10" aria-hidden="true" data-active={active}>
          <path d={sort.direction === "asc" ? "M1 7 5 3 9 7" : "M1 3 5 7 9 3"} />
        </svg>
      </button>
    </th>
  );
}

import Icon from "@/components/common/Icon";
import { COLUMN_LABELS } from "@/constants/browse-copy";
import type { SortHeaderProps } from "@/types/library/table";

export default function SortHeader({ column, sort, onSort }: SortHeaderProps) {
  const active = sort.column === column;
  const ariaSort = active ? (sort.direction === "asc" ? "ascending" : "descending") : "none";
  return (
    <th scope="col" className={`col-${column}`} aria-sort={ariaSort}>
      <button type="button" className="sort-button" onClick={() => onSort(column)}>
        {COLUMN_LABELS[column]}
        <span className="sort-glyph" data-active={active}>
          <Icon name={sort.direction === "asc" ? "chevron-up" : "chevron-down"} />
        </span>
      </button>
    </th>
  );
}

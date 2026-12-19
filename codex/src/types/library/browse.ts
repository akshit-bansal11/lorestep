export type Layout = "tiles" | "table";
export type SortColumn = "title" | "platform" | "rating" | "size" | "installed";
export type SortDirection = "asc" | "desc";

export interface SortState {
  column: SortColumn;
  direction: SortDirection;
}

export interface SortOption {
  sort: SortState;
  label: string;
}

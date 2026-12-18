import { CLEAR_SEARCH_LABEL, EMPTY_COPY } from "@/constants/library-copy";
import type { EmptyStateProps } from "@/types/library/components";

export default function EmptyState({ kind, query, message, onClearSearch }: EmptyStateProps) {
  if (kind === "failed") {
    return (
      <div role="alert" className="empty-state">
        <p>{message}</p>
        <p className="empty-state-hint">{EMPTY_COPY.restart}</p>
      </div>
    );
  }
  if (kind === "no-match") {
    return (
      <div role="status" className="empty-state">
        <p>{`No games match "${query}".`}</p>
        <button type="button" className="empty-state-action" onClick={onClearSearch}>
          {CLEAR_SEARCH_LABEL}
        </button>
      </div>
    );
  }
  const text = {
    loading: EMPTY_COPY.loading,
    scanning: EMPTY_COPY.scanning,
    empty: EMPTY_COPY.empty,
    "view-empty": EMPTY_COPY.viewEmpty,
    "folder-empty": EMPTY_COPY.folderEmpty,
  }[kind];
  return (
    <div role="status" className="empty-state">
      <p>{text}</p>
    </div>
  );
}

import type { KeyboardEvent } from "react";
import { NO_FOLDERS } from "@/constants/folder-copy";
import { folderRowId } from "@/lib/folders/folder-row-id";
import { treeRows } from "@/lib/folders/folder-tree";
import { treeNav } from "@/lib/folders/tree-nav";
import type { TreeRow } from "@/types/folders";
import type { FolderTreeProps } from "@/types/library/folder-tree";
import FolderTreeItem from "./FolderTreeItem";

export default function FolderTree({
  folders,
  counts,
  openIds,
  activeId,
  onSelect,
  onToggle,
}: FolderTreeProps) {
  if (folders.length === 0) {
    return (
      <p role="status" className="folder-empty">
        {NO_FOLDERS}
      </p>
    );
  }

  const rows = treeRows(folders, openIds);
  const tabStopId = rows.some((row) => row.id === activeId) ? activeId : (rows[0]?.id ?? null);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>, row: TreeRow) => {
    if (event.target !== event.currentTarget) return;
    const action = treeNav(
      event.key,
      rows,
      rows.findIndex((entry) => entry.id === row.id),
    );
    if (!action) return;
    event.preventDefault();
    if (action.type === "focus") document.getElementById(folderRowId(action.id))?.focus();
    else if (action.type === "select") onSelect(action.id);
    else onToggle(action.id);
  };

  return (
    <div role="tree" aria-label="Folders" className="folder-tree">
      {rows.map((row) => (
        <FolderTreeItem
          key={row.id}
          row={row}
          count={counts[row.id] ?? 0}
          active={row.id === activeId}
          tabbable={row.id === tabStopId}
          onSelect={onSelect}
          onToggle={onToggle}
          onKeyDown={handleKeyDown}
        />
      ))}
    </div>
  );
}

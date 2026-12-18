import { fold } from "@/lib/library/search-games";
import type { ChecklistRow, Folder } from "@/types/folders";
import { folderPath, treeRows } from "./folder-tree";

export function checklistRows(folders: readonly Folder[], query: string): ChecklistRow[] {
  const allOpen = new Set(folders.map((folder) => folder.id));
  const rows = treeRows(folders, allOpen);
  const trimmed = fold(query).trim();
  if (trimmed.length === 0) {
    return rows.map((row) => ({ id: row.id, label: row.name, depth: row.depth }));
  }
  const terms = trimmed.split(/\s+/);
  const matched: ChecklistRow[] = [];
  for (const row of rows) {
    const path = folderPath(folders, row.id);
    const folded = fold(path);
    if (terms.every((term) => folded.includes(term))) {
      matched.push({ id: row.id, label: path, depth: 0 });
    }
  }
  return matched;
}

import { TOP_LEVEL } from "@/constants/folder-copy";
import type { Folder, TreeRow } from "@/types/folders";

const FOLDER_COLLATOR = new Intl.Collator(undefined, {
  sensitivity: "base",
  numeric: true,
});

function indexById(folders: readonly Folder[]): Map<number, Folder> {
  const byId = new Map<number, Folder>();
  for (const folder of folders) {
    byId.set(folder.id, folder);
  }
  return byId;
}

function effectiveParentId(folder: Folder, byId: ReadonlyMap<number, Folder>): number | null {
  return folder.parentId !== null && byId.has(folder.parentId) ? folder.parentId : null;
}

function childrenByParent(
  folders: readonly Folder[],
  byId: ReadonlyMap<number, Folder>,
): Map<number | null, Folder[]> {
  const map = new Map<number | null, Folder[]>();
  for (const folder of folders) {
    const parentId = effectiveParentId(folder, byId);
    const list = map.get(parentId);
    if (list) {
      list.push(folder);
    } else {
      map.set(parentId, [folder]);
    }
  }
  return map;
}

export function sortFolders(folders: readonly Folder[]): Folder[] {
  return [...folders].sort((a, b) => {
    const byPosition = a.position - b.position;
    if (byPosition !== 0) return byPosition;
    const byName = FOLDER_COLLATOR.compare(a.name, b.name);
    if (byName !== 0) return byName;
    return a.id - b.id;
  });
}

export function treeRows(folders: readonly Folder[], openIds: ReadonlySet<number>): TreeRow[] {
  const sorted = sortFolders(folders);
  const byId = indexById(sorted);
  const children = childrenByParent(sorted, byId);
  const rows: TreeRow[] = [];
  const visited = new Set<number>();

  const visit = (parentId: number | null, depth: number): void => {
    const siblings = (children.get(parentId) ?? []).filter((child) => !visited.has(child.id));
    const setSize = siblings.length;
    for (const [index, folder] of siblings.entries()) {
      visited.add(folder.id);
      const directChildren = (children.get(folder.id) ?? []).filter(
        (child) => !visited.has(child.id),
      );
      const hasChildren = directChildren.length > 0;
      const open = hasChildren && openIds.has(folder.id);
      rows.push({
        id: folder.id,
        parentId,
        name: folder.name,
        depth,
        hasChildren,
        open,
        setSize,
        posInSet: index + 1,
      });
      if (open) visit(folder.id, depth + 1);
    }
  };

  visit(null, 0);
  return rows;
}

export function subtreeIds(folders: readonly Folder[], id: number): Set<number> {
  const byId = indexById(folders);
  if (!byId.has(id)) return new Set();
  const children = childrenByParent(folders, byId);
  const result = new Set<number>([id]);
  const queue: number[] = [id];
  while (queue.length > 0) {
    const current = queue.shift();
    if (current === undefined) continue;
    for (const child of children.get(current) ?? []) {
      if (result.has(child.id)) continue;
      result.add(child.id);
      queue.push(child.id);
    }
  }
  return result;
}

export function ancestorIds(folders: readonly Folder[], id: number): number[] {
  const byId = indexById(folders);
  let current = byId.get(id);
  if (!current) return [];
  const ancestors: number[] = [];
  const visited = new Set<number>([id]);
  while (current.parentId !== null) {
    const parent = byId.get(current.parentId);
    if (!parent || visited.has(parent.id)) break;
    visited.add(parent.id);
    ancestors.push(parent.id);
    current = parent;
  }
  return ancestors;
}

export function folderPath(folders: readonly Folder[], id: number): string {
  const byId = indexById(folders);
  const target = byId.get(id);
  if (!target) return "";
  const chain = [...ancestorIds(folders, id).reverse(), id];
  const names: string[] = [];
  for (const entryId of chain) {
    const entry = byId.get(entryId);
    if (entry) names.push(entry.name);
  }
  return names.join(" / ");
}

export function moveTargets(
  folders: readonly Folder[],
  id: number,
): { id: number | null; label: string }[] {
  const byId = indexById(folders);
  const folder = byId.get(id);
  if (!folder) return [];
  const currentParentId = effectiveParentId(folder, byId);
  const excluded = subtreeIds(folders, id);
  const allOpen = new Set(folders.map((entry) => entry.id));
  const rows = treeRows(folders, allOpen);
  const targets: { id: number | null; label: string }[] = [];
  if (currentParentId !== null) {
    targets.push({ id: null, label: TOP_LEVEL });
  }
  for (const row of rows) {
    if (excluded.has(row.id) || row.id === currentParentId) continue;
    targets.push({ id: row.id, label: folderPath(folders, row.id) });
  }
  return targets;
}

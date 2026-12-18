import type { TreeRow } from "@/types/folders";

export type TreeNav = { type: "focus" | "open" | "close" | "select"; id: number };

export function treeNav(key: string, rows: readonly TreeRow[], index: number): TreeNav | null {
  const current = rows[index];
  if (!current) return null;

  switch (key) {
    case "ArrowDown": {
      const next = rows[index + 1];
      return next ? { type: "focus", id: next.id } : null;
    }
    case "ArrowUp": {
      const prev = rows[index - 1];
      return prev ? { type: "focus", id: prev.id } : null;
    }
    case "Home": {
      const first = rows[0];
      return first ? { type: "focus", id: first.id } : null;
    }
    case "End": {
      const last = rows[rows.length - 1];
      return last ? { type: "focus", id: last.id } : null;
    }
    case "ArrowRight": {
      if (!current.hasChildren) return null;
      if (!current.open) return { type: "open", id: current.id };
      const firstChild = rows[index + 1];
      return firstChild && firstChild.parentId === current.id
        ? { type: "focus", id: firstChild.id }
        : null;
    }
    case "ArrowLeft": {
      if (current.hasChildren && current.open) return { type: "close", id: current.id };
      if (current.parentId === null) return null;
      const parent = rows.find((row) => row.id === current.parentId);
      return parent ? { type: "focus", id: parent.id } : null;
    }
    case "Enter":
    case " ":
      return { type: "select", id: current.id };
    default:
      return null;
  }
}

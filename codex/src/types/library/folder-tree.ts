import type { KeyboardEvent, ReactNode } from "react";
import type { Folder, TreeRow } from "@/types/folders";
import type { StoreStatus, View, ViewId } from "@/types/library";

export interface NavRailProps {
  view: View;
  counts: Record<ViewId, number>;
  stores: StoreStatus[];
  folders: Folder[];
  folderCounts: Record<number, number>;
  foldersError: string | null;
  openIds: ReadonlySet<number>;
  newFolderSlot: ReactNode;
  onSelect: (view: View) => void;
  onToggle: (id: number) => void;
  onNewFolder: () => void;
  onAddGame: () => void;
  onRetry: () => void;
  onRetryFolders: () => void;
  /** The account row, pinned to the rail's foot. */
  account: ReactNode;
}

export interface FolderTreeProps {
  folders: Folder[];
  counts: Record<number, number>;
  openIds: ReadonlySet<number>;
  activeId: number | null;
  onSelect: (id: number) => void;
  onToggle: (id: number) => void;
}

export interface FolderTreeItemProps {
  row: TreeRow;
  count: number;
  active: boolean;
  tabbable: boolean;
  onSelect: (id: number) => void;
  onToggle: (id: number) => void;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>, row: TreeRow) => void;
}

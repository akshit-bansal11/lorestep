export interface Folder {
  id: number;
  parentId: number | null;
  name: string;
  position: number;
}

export interface Membership {
  folderId: number;
  gameId: number;
}

export interface FoldersSnapshot {
  folders: Folder[];
  memberships: Membership[];
}

export interface TreeRow {
  id: number;
  parentId: number | null;
  name: string;
  depth: number;
  hasChildren: boolean;
  open: boolean;
  setSize: number;
  posInSet: number;
}

export interface ChecklistRow {
  id: number;
  label: string;
  depth: number;
}

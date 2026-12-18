import type { Folder, Membership } from "@/types/folders";

export interface FolderNameFormProps {
  label: string;
  initial: string;
  submitLabel: string;
  onSubmit: (name: string) => Promise<string | null>;
  onDone: () => void;
}

export interface MoveFolderFormProps {
  folder: Folder;
  folders: Folder[];
  onSubmit: (parentId: number | null) => Promise<string | null>;
  onDone: () => void;
}

export interface DeleteFolderDialogProps {
  folder: Folder;
  subfolders: number;
  games: number;
  onConfirm: () => Promise<string | null>;
  onClose: () => void;
}

export interface FolderToolbarProps {
  folder: Folder;
  folders: Folder[];
  memberships: Membership[];
  onCreate: (parentId: number | null, name: string) => Promise<string | null>;
  onRename: (id: number, name: string) => Promise<string | null>;
  onMove: (id: number, parentId: number | null) => Promise<string | null>;
  onDelete: (id: number) => Promise<string | null>;
}

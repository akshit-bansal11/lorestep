import type { Folder, Membership } from "@/types/folders";
import type { Game } from "@/types/library";

export interface FolderChecklistProps {
  game: Game;
  folders: Folder[];
  memberships: Membership[];
  onToggle: (folderId: number, gameId: number, member: boolean) => Promise<string | null>;
  onCreate: (name: string, gameId: number) => Promise<string | null>;
}

export interface RatingSelectProps {
  game: Game;
  onChange: (id: number, rating: number | null) => Promise<string | null>;
  onClose?: () => void;
}

export interface HideButtonProps {
  game: Game;
  onToggle: (id: number, hidden: boolean) => Promise<string | null>;
}

export interface HiddenNoticeProps {
  title: string;
  onUndo: () => void;
}

export interface HiddenGame {
  id: number;
  title: string;
}

export interface InstallButtonProps {
  game: Game;
  onInstall: (id: number) => Promise<string | null>;
  /** Opens the confirm dialog; nothing is handed off until the user confirms there. */
  onUninstall: (game: Game) => void;
}

export interface UninstallDialogProps {
  game: Game;
  onConfirm: (id: number) => Promise<string | null>;
  onClose: () => void;
}

export interface CoverActionsProps {
  game: Game;
  onChange: (id: number) => Promise<string | null>;
  onReset: (id: number) => Promise<string | null>;
}

export interface RatingStarsProps {
  rating: number | null;
}

export interface FolderLabelsProps {
  game: Game;
  folders: Folder[];
  memberships: Membership[];
}

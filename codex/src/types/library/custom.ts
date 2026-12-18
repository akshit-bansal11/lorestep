import type { CustomFields, CustomInput, PickedGame } from "@/types/custom";
import type { Game } from "@/types/library";

export interface CustomGameDialogProps {
  /** `null` adds a game; an object edits the game it came from. */
  initial: CustomFields | null;
  /** Opens the native file dialog; `null` when the user cancels. */
  onBrowse: () => Promise<PickedGame | null>;
  onSubmit: (input: CustomInput) => Promise<string | null>;
  onClose: () => void;
}

export interface RemoveGameDialogProps {
  game: Game;
  onConfirm: () => Promise<string | null>;
  onClose: () => void;
}

export interface CustomGameActionsProps {
  game: Game;
  onEdit: (id: number) => void;
  onRemove: (id: number) => void;
}

import type { CustomFields, CustomInput, PickedGame } from "@/types/custom";
import type { Game } from "@/types/library";

/** The open Add or Edit dialog: `id` is `null` when adding. */
export interface CustomDialogState {
  id: number | null;
  initial: CustomFields | null;
}

export interface UseCustomGamesArgs {
  games: readonly Game[];
  addCustom: (input: CustomInput) => Promise<string | null>;
  editCustom: (id: number, input: CustomInput) => Promise<string | null>;
  removeCustom: (id: number) => Promise<string | null>;
  /** A failure with no control of its own to show it next to, such as a context menu choice. */
  onError: (message: string) => void;
  onAdded: () => void;
  onRemoved: (id: number) => void;
}

export interface UseCustomGamesResult {
  dialog: CustomDialogState | null;
  removing: Game | null;
  openAdd: () => void;
  openEdit: (id: number) => void;
  openRemove: (id: number) => void;
  closeDialog: () => void;
  closeRemove: () => void;
  browse: () => Promise<PickedGame | null>;
  submit: (input: CustomInput) => Promise<string | null>;
  confirmRemove: () => Promise<string | null>;
}

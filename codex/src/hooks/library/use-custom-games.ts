import { useCallback, useState } from "react";
import { messageOf } from "@/lib/ipc/command-error";
import { getCustomGame, pickGameFile } from "@/lib/ipc/custom";
import type { CustomInput } from "@/types/custom";
import type { Game } from "@/types/library";
import type {
  CustomDialogState,
  UseCustomGamesArgs,
  UseCustomGamesResult,
} from "@/types/library/custom-games";

/** Open state and actions for adding, editing and removing hand-added games. */
export function useCustomGames({
  games,
  addCustom,
  editCustom,
  removeCustom,
  onError,
  onAdded,
  onRemoved,
}: UseCustomGamesArgs): UseCustomGamesResult {
  const [dialog, setDialog] = useState<CustomDialogState | null>(null);
  const [removing, setRemoving] = useState<Game | null>(null);

  const openAdd = useCallback(() => setDialog({ id: null, initial: null }), []);

  const openEdit = useCallback(
    (id: number) => {
      getCustomGame(id).then(
        (initial) => setDialog({ id, initial }),
        (error: unknown) => onError(messageOf(error)),
      );
    },
    [onError],
  );

  const openRemove = (id: number) => setRemoving(games.find((game) => game.id === id) ?? null);

  async function submit(input: CustomInput) {
    if (dialog?.id == null) {
      const message = await addCustom(input);
      if (message === null) onAdded();
      return message;
    }
    return editCustom(dialog.id, input);
  }

  async function confirmRemove() {
    if (removing === null) return null;
    const message = await removeCustom(removing.id);
    if (message === null) onRemoved(removing.id);
    return message;
  }

  return {
    dialog,
    removing,
    openAdd,
    openEdit,
    openRemove,
    closeDialog: () => setDialog(null),
    closeRemove: () => setRemoving(null),
    browse: pickGameFile,
    submit,
    confirmRemove,
  };
}

import { useEffect, useRef, useState } from "react";
import { REMOVE_BODY, REMOVE_CONFIRM, removeTitle } from "@/constants/custom-copy";
import { CANCEL } from "@/constants/folder-copy";
import type { RemoveGameDialogProps } from "@/types/library/custom";

/** Confirms taking a hand-added game out of the library. Its file is never touched. */
export default function RemoveGameDialog({ game, onConfirm, onClose }: RemoveGameDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  async function confirm() {
    setBusy(true);
    const message = await onConfirm();
    setBusy(false);
    if (message === null) onClose();
    else setError(message);
  }

  return (
    <dialog
      ref={ref}
      className="folder-dialog"
      aria-labelledby="remove-dialog-title"
      onClose={onClose}
    >
      <h2 id="remove-dialog-title">{removeTitle(game.title)}</h2>
      <p>{REMOVE_BODY}</p>
      {error !== "" && <p role="alert">{error}</p>}
      <div className="folder-dialog-actions">
        <button type="button" className="button" onClick={() => ref.current?.close()}>
          {CANCEL}
        </button>
        <button type="button" className="button" disabled={busy} onClick={confirm}>
          {REMOVE_CONFIRM}
        </button>
      </div>
    </dialog>
  );
}

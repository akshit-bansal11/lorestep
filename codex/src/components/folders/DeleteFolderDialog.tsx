import { useEffect, useRef, useState } from "react";

import { CANCEL, DELETE_FOLDER, deleteBody, deleteTitle } from "@/constants/folder-copy";
import type { DeleteFolderDialogProps } from "@/types/library/folder-toolbar";

export default function DeleteFolderDialog({
  folder,
  subfolders,
  games,
  onConfirm,
  onClose,
}: DeleteFolderDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  async function handleConfirm() {
    setBusy(true);
    const message = await onConfirm();
    setBusy(false);
    if (message === null) {
      onClose();
    } else {
      setError(message);
    }
  }

  return (
    <dialog
      ref={ref}
      className="folder-dialog"
      aria-labelledby="folder-dialog-title"
      onClose={onClose}
    >
      <h2 id="folder-dialog-title">{deleteTitle(folder.name)}</h2>
      <p>{deleteBody(subfolders, games)}</p>
      {error !== null && <p role="alert">{error}</p>}
      <div className="folder-dialog-actions">
        <button
          type="button"
          className="folder-button"
          autoFocus
          onClick={() => ref.current?.close()}
        >
          {CANCEL}
        </button>
        <button type="button" className="folder-button" disabled={busy} onClick={handleConfirm}>
          {DELETE_FOLDER}
        </button>
      </div>
    </dialog>
  );
}

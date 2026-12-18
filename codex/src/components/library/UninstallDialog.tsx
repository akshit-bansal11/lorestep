import { useEffect, useRef, useState } from "react";
import { CANCEL } from "@/constants/folder-copy";
import { PLATFORM_LABELS } from "@/constants/labels";
import { CONFIRM_UNINSTALL, UNINSTALL_BODY, uninstallTitle } from "@/constants/library-copy";
import { isHandoffPlatform } from "@/lib/library/is-handoff-platform";
import type { UninstallDialogProps } from "@/types/library/game-actions";

export default function UninstallDialog({ game, onConfirm, onClose }: UninstallDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  async function handleConfirm() {
    setBusy(true);
    const message = await onConfirm(game.id);
    setBusy(false);
    if (message === null) {
      ref.current?.close();
    } else {
      setError(message);
    }
  }

  return (
    <dialog
      ref={ref}
      className="folder-dialog"
      aria-labelledby="uninstall-dialog-title"
      onClose={onClose}
    >
      <h2 id="uninstall-dialog-title">
        {uninstallTitle(game.title, PLATFORM_LABELS[game.platform])}
      </h2>
      {isHandoffPlatform(game.platform) && <p>{UNINSTALL_BODY[game.platform]}</p>}
      {error !== null && <p role="alert">{error}</p>}
      <div className="folder-dialog-actions">
        <button type="button" className="button" onClick={() => ref.current?.close()}>
          {CANCEL}
        </button>
        <button type="button" className="button" disabled={busy} onClick={handleConfirm}>
          {CONFIRM_UNINSTALL}
        </button>
      </div>
    </dialog>
  );
}

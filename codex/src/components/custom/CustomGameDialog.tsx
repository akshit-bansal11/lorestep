import type { FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { EMPTY_CUSTOM_FIELDS } from "@/constants/custom";
import {
  ADD_GAME_LABEL,
  ADD_GAME_TITLE,
  ARGS_LABEL,
  BROWSE_LABEL,
  EDIT_GAME_TITLE,
  FILE_LABEL,
  NO_FILE_CHOSEN,
  SAVE_LABEL,
  TITLE_LABEL,
  WORK_DIR_HINT,
  WORK_DIR_LABEL,
} from "@/constants/custom-copy";
import { CANCEL } from "@/constants/folder-copy";
import { messageOf } from "@/lib/ipc/command-error";
import type { CustomFields } from "@/types/custom";
import type { CustomGameDialogProps } from "@/types/library/custom";

/** Adds a hand-made game, or edits one when `initial` is given. */
export default function CustomGameDialog({
  initial,
  onBrowse,
  onSubmit,
  onClose,
}: CustomGameDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [fields, setFields] = useState<CustomFields>(initial ?? EMPTY_CUSTOM_FIELDS);
  // A nonce for the file picked here; empty keeps the edited game's own file.
  const [pick, setPick] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  function change(key: keyof CustomFields, value: string) {
    setFields((current) => ({ ...current, [key]: value }));
  }

  async function browse() {
    setError("");
    try {
      const picked = await onBrowse();
      if (picked === null) return;
      setPick(picked.nonce);
      setFields((current) => ({
        ...current,
        path: picked.displayPath,
        title: current.title.trim() === "" ? picked.title : current.title,
      }));
    } catch (failure: unknown) {
      setError(messageOf(failure));
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const message = await onSubmit({
      title: fields.title,
      pick,
      args: fields.args,
      workDir: fields.workDir,
    });
    setBusy(false);
    if (message === null) onClose();
    else setError(message);
  }

  return (
    <dialog
      ref={ref}
      className="folder-dialog custom-dialog"
      aria-labelledby="custom-dialog-title"
      onClose={onClose}
    >
      <h2 id="custom-dialog-title">{initial ? EDIT_GAME_TITLE : ADD_GAME_TITLE}</h2>
      <form className="custom-form" onSubmit={submit}>
        <fieldset className="custom-file">
          <legend className="folder-form-label">{FILE_LABEL}</legend>
          <div className="custom-file-row">
            <span className="custom-file-path selectable">{fields.path || NO_FILE_CHOSEN}</span>
            <button type="button" className="button" onClick={browse}>
              {BROWSE_LABEL}
            </button>
          </div>
        </fieldset>
        <label className="folder-form-label">
          {TITLE_LABEL}
          <input
            type="text"
            className="folder-form-field"
            maxLength={128}
            value={fields.title}
            onChange={(event) => change("title", event.target.value)}
          />
        </label>
        <label className="folder-form-label">
          {ARGS_LABEL}
          <input
            type="text"
            className="folder-form-field"
            maxLength={2048}
            value={fields.args}
            onChange={(event) => change("args", event.target.value)}
          />
        </label>
        <label className="folder-form-label">
          {WORK_DIR_LABEL}
          <input
            type="text"
            className="folder-form-field"
            value={fields.workDir}
            onChange={(event) => change("workDir", event.target.value)}
          />
          <span className="custom-hint">{WORK_DIR_HINT}</span>
        </label>
        {error !== "" && <p role="alert">{error}</p>}
        <div className="folder-dialog-actions">
          <button type="button" className="button" onClick={() => ref.current?.close()}>
            {CANCEL}
          </button>
          <button
            type="submit"
            className="button button-primary"
            disabled={busy || fields.path === ""}
          >
            {initial ? SAVE_LABEL : ADD_GAME_LABEL}
          </button>
        </div>
      </form>
    </dialog>
  );
}

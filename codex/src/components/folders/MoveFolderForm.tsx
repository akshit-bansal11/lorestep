import { useState } from "react";
import type { FormEvent } from "react";

import { CANCEL, MOVE_FOLDER, MOVE_TO_LABEL } from "@/constants/folder-copy";
import { moveTargets } from "@/lib/folders/folder-tree";
import type { MoveFolderFormProps } from "@/types/library/folder-toolbar";

export default function MoveFolderForm({ folder, folders, onSubmit, onDone }: MoveFolderFormProps) {
  const targets = moveTargets(folders, folder.id);
  const [value, setValue] = useState(targets[0] ? String(targets[0].id ?? "") : "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const message = await onSubmit(value === "" ? null : Number(value));
    setBusy(false);
    if (message === null) {
      onDone();
    } else {
      setError(message);
    }
  }

  return (
    <form className="folder-form" onSubmit={handleSubmit}>
      <label className="folder-form-label">
        {MOVE_TO_LABEL}
        <select
          className="folder-form-field"
          value={value}
          onChange={(event) => setValue(event.target.value)}
        >
          {targets.map((target) => (
            <option key={target.id ?? "top"} value={target.id ?? ""}>
              {target.label}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className="folder-button" disabled={busy || targets.length === 0}>
        {MOVE_FOLDER}
      </button>
      <button type="button" className="folder-button" onClick={onDone}>
        {CANCEL}
      </button>
      {error !== null && <p role="alert">{error}</p>}
    </form>
  );
}

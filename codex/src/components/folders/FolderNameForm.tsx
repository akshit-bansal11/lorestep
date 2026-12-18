import { useEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";

import { CANCEL } from "@/constants/folder-copy";
import type { FolderNameFormProps } from "@/types/library/folder-toolbar";

export default function FolderNameForm({
  label,
  initial,
  submitLabel,
  onSubmit,
  onDone,
}: FolderNameFormProps) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const message = await onSubmit(name);
    setBusy(false);
    if (message === null) {
      onDone();
    } else {
      setError(message);
    }
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") onDone();
  }

  return (
    <form className="folder-form" onSubmit={handleSubmit}>
      <label className="folder-form-label">
        {label}
        <input
          type="text"
          ref={inputRef}
          className="folder-form-field"
          maxLength={64}
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={handleKeyDown}
        />
      </label>
      <button type="submit" className="folder-button" disabled={busy}>
        {submitLabel}
      </button>
      <button type="button" className="folder-button" onClick={onDone}>
        {CANCEL}
      </button>
      {error !== null && <p role="alert">{error}</p>}
    </form>
  );
}

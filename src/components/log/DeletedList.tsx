"use client";

import { useCallback, useEffect, useState } from "react";
import { LOG_CONTROL_CLASS } from "@/constants/log/classes";
import { LIBRARY_COPY } from "@/constants/log/copy";
import { ENTRY_LIMITS } from "@/constants/log/entries";
import { fetchDeletedEntries } from "@/lib/api/log-client";
import type { DeletedEntry } from "@/types/log/entry";
import type { RecentlyDeletedProps } from "@/types/log/recently-deleted";
import { failureMessage } from "@/utils/log/failure-message";
import { formatDate } from "@/utils/log/format-date";

const copy = LIBRARY_COPY.deleted;
const days = String(ENTRY_LIMITS.restoreWindowDays);

/**
 * The dialog's contents, mounted only while it is open, so each opening reads afresh. Messages
 * live here because the toasts are inert behind a modal dialog.
 */
export default function DeletedList({ onRestore }: RecentlyDeletedProps) {
  const [items, setItems] = useState<DeletedEntry[] | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState("");

  const show = useCallback((result: Awaited<ReturnType<typeof fetchDeletedEntries>>) => {
    if (result.ok) setItems(result.data);
    else setError(failureMessage(result.failure));
  }, []);

  useEffect(() => {
    void fetchDeletedEntries().then(show);
  }, [show]);

  function retry() {
    setError("");
    void fetchDeletedEntries().then(show);
  }

  async function restore(entry: DeletedEntry) {
    setBusy(entry.id);
    setError("");
    setDone("");
    const result = await onRestore(entry);
    setBusy("");
    if (!result.ok) {
      setError(failureMessage(result.failure));
      return;
    }
    setDone(LIBRARY_COPY.remove.restored.replace("{title}", entry.title));
    setItems((prev) => prev?.filter((item) => item.id !== entry.id) ?? null);
  }

  return (
    <div className="flex flex-col gap-3 text-[13px]">
      <p className="text-muted">{copy.intro.replace("{days}", days)}</p>
      <p className="text-ink" role="status">
        {done}
      </p>
      <div role="alert">
        {error !== "" && <p className="text-danger">{error}</p>}
        {error !== "" && items === null && (
          <button className={LOG_CONTROL_CLASS} onClick={retry} type="button">
            {LIBRARY_COPY.retry}
          </button>
        )}
      </div>
      {items === null && error === "" && <p className="text-muted">{copy.loading}</p>}
      {items?.length === 0 && <p className="text-muted">{copy.empty.replace("{days}", days)}</p>}
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {items?.map((entry) => (
          <li className="flex items-center justify-between gap-3" key={entry.id}>
            <span className="min-w-0">
              <span className="block truncate text-ink">{entry.title}</span>
              <span className="block text-muted">
                {copy.deletedOn.replace("{date}", formatDate(entry.deletedAt))}
              </span>
            </span>
            <button
              aria-label={copy.restoreLabel.replace("{title}", entry.title)}
              className={LOG_CONTROL_CLASS}
              disabled={busy !== ""}
              onClick={() => restore(entry)}
              type="button"
            >
              {copy.restore}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

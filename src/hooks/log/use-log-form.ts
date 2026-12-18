"use client";

import { useCallback, useState } from "react";

import { createEntry } from "@/lib/api/log-client";
import type { TimelineLogTarget } from "@/types/canon/timeline";
import type { LogDraft, LogDraftErrors, LogDraftField } from "@/types/log/log-draft";
import type { SearchResult } from "@/types/metadata/metadata";
import { failureMessage } from "@/utils/log/failure-message";
import { createInputFromLogDraft, emptyLogDraft, validateLogDraft } from "@/utils/log/log-draft";

export type LogFormStatus = "idle" | "saving" | "saved" | "error";

export interface UseLogForm {
  draft: LogDraft;
  errors: LogDraftErrors;
  setField: (field: LogDraftField, value: string) => void;
  touch: (field: LogDraftField) => void;
  pinned: SearchResult | null;
  pin: (result: SearchResult | null) => void;
  status: LogFormStatus;
  message: string;
  submit: () => Promise<void>;
}

/** Form state, blur/submit validation, optional pin, and POST `/api/v1/entries` for a timeline row. */
export function useLogForm(target: TimelineLogTarget): UseLogForm {
  const [draft, setDraft] = useState<LogDraft>(() => emptyLogDraft(target));
  const [errors, setErrors] = useState<LogDraftErrors>({});
  const [pinned, setPinned] = useState<SearchResult | null>(null);
  const [status, setStatus] = useState<LogFormStatus>("idle");
  const [message, setMessage] = useState("");

  const setField = useCallback(
    (field: LogDraftField, value: string) => {
      const next = { ...draft, [field]: value };
      setDraft(next);
      setErrors((current) => {
        if (current[field] === undefined) return current;
        const checked = validateLogDraft(next);
        if (checked[field] === current[field]) return current;
        const updated = { ...current };
        if (checked[field] === undefined) delete updated[field];
        else updated[field] = checked[field];
        return updated;
      });
    },
    [draft],
  );

  const touch = useCallback(
    (field: LogDraftField) => {
      const checked = validateLogDraft(draft);
      setErrors((current) => {
        const nextError = checked[field];
        if (current[field] === nextError) return current;
        const updated = { ...current };
        if (nextError === undefined) delete updated[field];
        else updated[field] = nextError;
        return updated;
      });
    },
    [draft],
  );

  const pin = useCallback((result: SearchResult | null) => {
    setPinned(result);
  }, []);

  const submit = useCallback(async () => {
    if (status === "saving") return;
    const found = validateLogDraft(draft);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }
    setErrors({});
    setStatus("saving");
    setMessage("");
    const result = await createEntry(createInputFromLogDraft(draft, pinned, target.gameId));
    if (result.ok) {
      setStatus("saved");
      return;
    }
    setStatus("error");
    setMessage(failureMessage(result.failure));
  }, [draft, pinned, status, target.gameId]);

  return { draft, errors, setField, touch, pinned, pin, status, message, submit };
}

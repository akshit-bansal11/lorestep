"use client";

import { useCallback, useReducer, useState } from "react";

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

interface FormState {
  draft: LogDraft;
  errors: LogDraftErrors;
}

type FormAction =
  | { type: "setField"; field: LogDraftField; value: string }
  | { type: "touch"; field: LogDraftField }
  | { type: "setErrors"; errors: LogDraftErrors };

function createInitialState(target: TimelineLogTarget): FormState {
  return { draft: emptyLogDraft(target), errors: {} };
}

function syncFieldError(
  errors: LogDraftErrors,
  draft: LogDraft,
  field: LogDraftField,
): LogDraftErrors {
  const checked = validateLogDraft(draft);
  const nextError = checked[field];
  if (errors[field] === nextError) return errors;
  const updated = { ...errors };
  if (nextError === undefined) delete updated[field];
  else updated[field] = nextError;
  return updated;
}

function formReducer(state: FormState, action: FormAction): FormState {
  if (action.type === "setErrors") {
    return { draft: state.draft, errors: action.errors };
  }
  if (action.type === "touch") {
    const errors = syncFieldError(state.errors, state.draft, action.field);
    return errors === state.errors ? state : { draft: state.draft, errors };
  }
  const draft = { ...state.draft, [action.field]: action.value };
  const errors =
    state.errors[action.field] === undefined
      ? state.errors
      : syncFieldError(state.errors, draft, action.field);
  return { draft, errors };
}

/** Form state, blur/submit validation, optional pin, and POST `/api/v1/entries` for a timeline row. */
export function useLogForm(target: TimelineLogTarget): UseLogForm {
  const [{ draft, errors }, dispatch] = useReducer(formReducer, target, createInitialState);
  const [pinned, setPinned] = useState<SearchResult | null>(null);
  const [status, setStatus] = useState<LogFormStatus>("idle");
  const [message, setMessage] = useState("");

  const setField = useCallback((field: LogDraftField, value: string) => {
    dispatch({ type: "setField", field, value });
  }, []);

  const touch = useCallback((field: LogDraftField) => {
    dispatch({ type: "touch", field });
  }, []);

  const pin = useCallback((result: SearchResult | null) => {
    setPinned(result);
  }, []);

  const submit = useCallback(async () => {
    if (status === "saving") return;
    const found = validateLogDraft(draft);
    if (Object.keys(found).length > 0) {
      dispatch({ type: "setErrors", errors: found });
      return;
    }
    dispatch({ type: "setErrors", errors: {} });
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

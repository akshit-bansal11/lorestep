"use client";

import { useCallback, useReducer, useState } from "react";
import { ENTRY_LIMITS } from "@/constants/log/entries";
import { type DuplicateCheckStatus, useDuplicateCheck } from "@/hooks/log/use-duplicate-check";
import { createEntry, patchEntry } from "@/lib/api/log-client";
import type { DuplicateRequest } from "@/schemas/log/duplicate";
import type { TimelineLogTarget } from "@/types/canon/timeline";
import type { DuplicateMatch } from "@/types/log/duplicate";
import type { LogDraft, LogDraftErrors, LogDraftField } from "@/types/log/log-draft";
import type { SearchResult } from "@/types/metadata/metadata";
import { sourceOf } from "@/utils/log/entry-from-result";
import { failureMessage } from "@/utils/log/failure-message";
import { createInputFromLogDraft, emptyLogDraft, validateLogDraft } from "@/utils/log/log-draft";
import { isMediaKind } from "@/utils/log/media-kind";

export type LogFormStatus = "idle" | "saving" | "error";

export interface UseLogForm {
  draft: LogDraft;
  errors: LogDraftErrors;
  setField: (field: LogDraftField, value: string) => void;
  touch: (field: LogDraftField) => void;
  pinned: SearchResult | null;
  pin: (result: SearchResult | null) => void;
  status: LogFormStatus;
  message: string;
  duplicateStatus: DuplicateCheckStatus;
  pendingDuplicates: DuplicateMatch[];
  submit: (acknowledged?: boolean) => Promise<void>;
  linkDuplicate: (match: DuplicateMatch) => Promise<boolean>;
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

function buildDuplicateCandidate(
  draft: LogDraft,
  pinned: SearchResult | null,
  gameId: string | null,
): DuplicateRequest {
  const kind = isMediaKind(draft.kind) ? draft.kind : (pinned?.type ?? "movie");
  return {
    kind,
    title: draft.title.trim().slice(0, ENTRY_LIMITS.title),
    ext:
      pinned !== null
        ? { source: sourceOf(pinned), id: pinned.id.slice(0, ENTRY_LIMITS.extId) }
        : null,
    gameId: kind === "game" && gameId !== null && gameId !== "" ? gameId : null,
  };
}

/** Form state, blur/submit validation, optional pin, and POST `/api/v1/entries` for a timeline row; `onSaved` runs after a successful save. */
export function useLogForm(
  target: TimelineLogTarget,
  onSaved: (title: string) => void,
): UseLogForm {
  const [{ draft, errors }, dispatch] = useReducer(formReducer, target, createInitialState);
  const [pinned, setPinned] = useState<SearchResult | null>(null);
  const [status, setStatus] = useState<LogFormStatus>("idle");
  const [message, setMessage] = useState("");
  const {
    status: duplicateStatus,
    matches: pendingDuplicates,
    check: checkForDuplicates,
    reset: resetDuplicates,
  } = useDuplicateCheck();

  const setField = useCallback(
    (field: LogDraftField, value: string) => {
      dispatch({ type: "setField", field, value });
      if (field === "title" || field === "kind") {
        resetDuplicates();
      }
    },
    [resetDuplicates],
  );

  const touch = useCallback((field: LogDraftField) => {
    dispatch({ type: "touch", field });
  }, []);

  const pin = useCallback(
    (result: SearchResult | null) => {
      setPinned(result);
      resetDuplicates();
    },
    [resetDuplicates],
  );

  const submit = useCallback(
    async (acknowledged = false) => {
      if (status === "saving" || duplicateStatus === "checking") return;
      const found = validateLogDraft(draft);
      if (Object.keys(found).length > 0) {
        dispatch({ type: "setErrors", errors: found });
        resetDuplicates();
        return;
      }
      dispatch({ type: "setErrors", errors: {} });
      setMessage("");

      if (!acknowledged) {
        const candidate = buildDuplicateCandidate(draft, pinned, target.gameId);
        const matches = await checkForDuplicates(candidate);
        if (matches === null || matches.length > 0) return;
      } else {
        resetDuplicates();
      }

      setStatus("saving");
      const result = await createEntry(createInputFromLogDraft(draft, pinned, target.gameId));
      if (result.ok) {
        setStatus("idle");
        onSaved(draft.title.trim());
        return;
      }
      setStatus("error");
      setMessage(failureMessage(result.failure));
    },
    [
      checkForDuplicates,
      draft,
      duplicateStatus,
      onSaved,
      pinned,
      resetDuplicates,
      status,
      target.gameId,
    ],
  );

  const linkDuplicate = useCallback(
    async (match: DuplicateMatch): Promise<boolean> => {
      if (
        status === "saving" ||
        duplicateStatus === "checking" ||
        target.gameId === null ||
        target.gameId === ""
      ) {
        return false;
      }
      setStatus("saving");
      setMessage("");
      const result = await patchEntry(match.id, { gameId: target.gameId });
      if (result.ok) {
        resetDuplicates();
        setStatus("idle");
        return true;
      }
      setStatus("error");
      setMessage(failureMessage(result.failure));
      return false;
    },
    [duplicateStatus, resetDuplicates, status, target.gameId],
  );

  return {
    draft,
    errors,
    setField,
    touch,
    pinned,
    pin,
    status,
    message,
    duplicateStatus,
    pendingDuplicates,
    submit,
    linkDuplicate,
  };
}

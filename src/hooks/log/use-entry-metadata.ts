"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { fetchEntryMetadata } from "@/lib/api/entry-detail-client";
import type { Entry } from "@/types/log/entry";
import type { EntryMetadata } from "@/types/log/entry-metadata";
import { failureMessage } from "@/utils/log/failure-message";

export interface EntryMetadataState {
  status: "idle" | "loading" | "ready" | "empty" | "error";
  data: EntryMetadata | null;
  message: string;
  retry: () => void;
}

interface LoadedMetadata {
  key: string;
  status: "ready" | "empty" | "error";
  data: EntryMetadata | null;
  message: string;
}

function hasDetails(data: EntryMetadata): boolean {
  return (
    (data.description?.trim() ?? "") !== "" ||
    (data.genres?.length ?? 0) > 0 ||
    (data.themes?.length ?? 0) > 0 ||
    (data.people?.length ?? 0) > 0
  );
}

/**
 * Fetches overview, genres, themes and cast/team for the open entry modal.
 * Keyed on `entry.id` so inline edits to the entry never trigger a refetch.
 */
export function useEntryMetadata(entry: Entry | null): EntryMetadataState {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<LoadedMetadata | null>(null);
  const entryRef = useRef<Entry | null>(entry);

  const entryId = entry?.id ?? null;
  const key = entryId === null ? null : `${entryId}|${attempt}`;

  useEffect(() => {
    entryRef.current = entry;
  }, [entry]);

  useEffect(() => {
    const currentEntry = entryRef.current;
    if (key === null || currentEntry === null) return;
    let cancelled = false;
    fetchEntryMetadata(currentEntry).then((result) => {
      if (cancelled) return;
      if (!result.ok && result.failure.status === 404) {
        setLoaded({ key, status: "empty", data: null, message: "" });
        return;
      }
      if (!result.ok) {
        setLoaded({
          key,
          status: "error",
          data: null,
          message: failureMessage(result.failure),
        });
        return;
      }
      if (result.data === null || !hasDetails(result.data)) {
        setLoaded({ key, status: "empty", data: null, message: "" });
        return;
      }
      setLoaded({ key, status: "ready", data: result.data, message: "" });
    });
    return () => {
      cancelled = true;
    };
  }, [key]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  if (key === null) {
    return { status: "idle", data: null, message: "", retry };
  }
  if (loaded === null || loaded.key !== key) {
    return { status: "loading", data: null, message: "", retry };
  }
  return { status: loaded.status, data: loaded.data, message: loaded.message, retry };
}

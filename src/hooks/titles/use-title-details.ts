"use client";

import { useEffect, useState } from "react";
import { fetchTitle } from "@/lib/api/title-client";
import type { TitleDetails } from "@/types/titles/title";

export type TitleDetailsState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; details: TitleDetails };

interface Settled {
  query: string;
  details: TitleDetails | null;
}

/** Loads one title's details while the card is open. `query` null means the title has no id yet. */
export function useTitleDetails(query: string | null): TitleDetailsState {
  const [settled, setSettled] = useState<Settled | null>(null);

  useEffect(() => {
    if (query === null) return;
    let cancelled = false;
    fetchTitle(query).then((result) => {
      if (!cancelled) setSettled({ query, details: result.ok ? result.data : null });
    });
    return () => {
      cancelled = true;
    };
  }, [query]);

  if (query === null) return { status: "idle" };
  if (settled === null || settled.query !== query) return { status: "loading" };
  return settled.details === null
    ? { status: "error" }
    : { status: "ready", details: settled.details };
}

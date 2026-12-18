import type { MediaKind } from "@/types/metadata/metadata";

/** Form state for logging a timeline title: every field a string so half-typed values survive. */
export interface LogDraft {
  title: string;
  kind: MediaKind | "";
  status: string;
  rating: string;
  seasons: string;
  episodes: string;
  chapters: string;
  volumes: string;
  playMinutes: string;
  started: string;
  completed: string;
}

export type LogDraftField = keyof LogDraft;
export type LogDraftErrors = Partial<Record<LogDraftField, string>>;

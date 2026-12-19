import { ENTRY_LIMITS, RATING_MAX, RATING_MIN } from "@/constants/log/entries";
import { PROGRESS_FIELDS } from "@/constants/log/library";
import { LOG_FORM_COPY } from "@/constants/log/log-form-copy";
import { CANONICAL_STATUSES } from "@/constants/log/statuses";
import type { TimelineLogTarget } from "@/types/canon/timeline";
import type { EntryCreateInput } from "@/types/log/entry-input";
import type { LogDraft, LogDraftErrors } from "@/types/log/log-draft";
import type { MediaKind, SearchResult } from "@/types/metadata/metadata";
import { dateInputToIso } from "@/utils/log/date-input";
import { entryFromResult } from "@/utils/log/entry-from-result";
import { isMediaKind } from "@/utils/log/media-kind";
import { pick } from "@/utils/log/pick";

const { errors: copy } = LOG_FORM_COPY;

function isWhole(value: string, min: number, max: number): boolean {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return false;
  const number = Number(trimmed);
  return number >= min && number <= max;
}

/** Build the initial quick-log draft from a timeline row's target. */
export function emptyLogDraft(target: TimelineLogTarget): LogDraft {
  return {
    title: target.title,
    kind: target.kind ?? "",
    status: "",
    rating: "",
    seasons: "",
    episodes: "",
    chapters: "",
    volumes: "",
    playMinutes: "",
    started: "",
    completed: "",
  };
}

/** Field errors by name; empty object when the draft is ready to submit. */
export function validateLogDraft(draft: LogDraft): LogDraftErrors {
  const found: LogDraftErrors = {};
  const trimmedTitle = draft.title.trim();

  if (trimmedTitle === "") {
    found.title = copy.titleRequired;
  } else if (trimmedTitle.length > ENTRY_LIMITS.title) {
    found.title = copy.titleTooLong.replace("{max}", String(ENTRY_LIMITS.title));
  }

  if (!isMediaKind(draft.kind)) {
    found.kind = copy.kindRequired;
  }

  if (draft.rating.trim() !== "" && !isWhole(draft.rating, RATING_MIN, RATING_MAX)) {
    found.rating = copy.rating;
  }

  if (isMediaKind(draft.kind)) {
    for (const field of PROGRESS_FIELDS[draft.kind]) {
      const value = draft[field.key];
      if (value.trim() !== "" && !isWhole(value, 0, ENTRY_LIMITS.progressValue)) {
        found[field.key] = copy.count.replace("{label}", field.label);
      }
    }
  }

  const startedText = draft.started.trim();
  const completedText = draft.completed.trim();
  const startedIso = startedText === "" ? null : dateInputToIso(startedText);
  const completedIso = completedText === "" ? null : dateInputToIso(completedText);

  if (startedText !== "" && startedIso === null) {
    found.started = copy.date;
  }
  if (completedText !== "" && completedIso === null) {
    found.completed = copy.date;
  }
  if (startedIso !== null && completedIso !== null && completedIso < startedIso) {
    found.completed = copy.completedBeforeStarted;
  }

  return found;
}

/** Build the POST /api/v1/entries body from a validated draft and optional pinned search hit. */
export function createInputFromLogDraft(
  draft: LogDraft,
  pinned: SearchResult | null,
  gameId: string | null,
): EntryCreateInput {
  const kind: MediaKind = isMediaKind(draft.kind) ? draft.kind : (pinned?.type ?? "movie");
  const title = draft.title.trim().slice(0, ENTRY_LIMITS.title);
  const input: EntryCreateInput =
    pinned !== null ? { ...entryFromResult(pinned, null), kind, title } : { kind, title };

  const status = pick(CANONICAL_STATUSES, draft.status);
  if (status !== null) input.status = status;

  const ratingText = draft.rating.trim();
  if (ratingText !== "" && isWhole(ratingText, RATING_MIN, RATING_MAX)) {
    input.rating = Number(ratingText);
  }

  const progress: NonNullable<EntryCreateInput["progress"]> = {};
  let hasProgress = false;
  for (const field of PROGRESS_FIELDS[kind]) {
    const value = draft[field.key].trim();
    if (value !== "" && isWhole(value, 0, ENTRY_LIMITS.progressValue)) {
      progress[field.key] = Number(value);
      hasProgress = true;
    }
  }
  if (hasProgress) input.progress = progress;

  const startedAt = dateInputToIso(draft.started.trim());
  if (startedAt !== null) input.startedAt = startedAt;

  const completedAt = dateInputToIso(draft.completed.trim());
  if (completedAt !== null) input.completedAt = completedAt;

  if (kind === "game" && gameId !== null && gameId !== "") {
    input.gameId = gameId;
  }

  return input;
}

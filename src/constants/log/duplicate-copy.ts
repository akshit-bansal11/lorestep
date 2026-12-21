import type { DuplicateReason } from "@/types/log/duplicate";

/** Every string the duplicate-check notice shows (UX-12). */
export const DUPLICATE_COPY = {
  warn: "You already have {title}",
  warnArchived: "{title} is in your archive",
  warnAdoptable: "You already have {title} without a game link",
  open: "Open it",
  openArchived: "Open it to unarchive",
  addAnyway: "Add anyway",
  link: "Link it to this game",
  checking: "Checking your library…",
  unavailable: "Could not check for duplicates.",
  reasons: {
    "game-id": "Matched this game in your library.",
    ext: "Matched the same external ID.",
    title: "Matched the same title.",
    "alt-title": "Matched an alternate title.",
    similar: "Matched a very similar title.",
    adoptable: "Matched an unlinked game with the same title.",
  } satisfies Record<DuplicateReason, string>,
} as const;

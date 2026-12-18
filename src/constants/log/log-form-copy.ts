import type { MediaKind } from "@/types/metadata/metadata";

/** Every string the timeline row quick-log form and picker show (UX-12). */
export const LOG_FORM_COPY = {
  errors: {
    titleRequired: "Enter a title.",
    titleTooLong: "Title must be {max} characters or fewer.",
    kindRequired: "Choose a type.",
    rating: "Rating must be a whole number from 1 to 10.",
    count: "{label} must be a whole number from 0 to 100000.",
    date: "Enter a real date.",
    completedBeforeStarted: "Completed date cannot be before started date.",
  },
  fields: {
    title: "Title",
    kind: "Kind",
    status: "Status",
    noStatus: "No status",
    rating: "Rating (1 to 10)",
    noRating: "No rating",
    started: "Started",
    completed: "Completed",
  },
  kindLabels: {
    movie: "Movie",
    series: "Series",
    anime: "Anime",
    manga: "Manga",
    game: "Game",
  } satisfies Record<MediaKind, string>,
  pinPicker: {
    legend: "Match the exact title (optional)",
    searchLabel: "Search for a match",
    searchAction: "Search",
    searching: "Searching…",
    retry: "Retry",
    empty: "No matches. You can still add it as typed.",
    results: "Matching titles",
    pick: "Match {title}",
    unpin: "Unpin",
    pinned: "Matched",
  },
  actions: {
    submit: "Add to library",
    submitting: "Adding…",
    cancel: "Cancel",
    openLibrary: "Open library",
    close: "Close",
  },
  dialog: {
    heading: "Add to your library",
    rowButton: "Add {title} to your library",
    saved: 'Added "{title}" to your library.',
  },
} as const;

import type { ScreenType } from "@/types/canon/screen";
import type { MediaKind } from "@/types/metadata/metadata";

/** Maps a screen entry's source type to a library MediaKind and fallback picker choices. */
export function kindForScreenType(type: ScreenType | null): {
  kind: MediaKind | null;
  kindChoices: readonly MediaKind[];
} {
  switch (type) {
    case "tv":
      return { kind: "series", kindChoices: ["series"] };
    case "movie":
      return { kind: "movie", kindChoices: ["movie"] };
    case "animated":
    case "special":
    case "ova":
      return { kind: null, kindChoices: ["movie", "series", "anime"] };
    case null:
      return { kind: null, kindChoices: ["movie", "series"] };
  }
}

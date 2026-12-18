import type { Platform } from "@/types/library";

export const PLATFORM_LABELS: Record<Platform, string> = {
  steam: "Steam",
  epic: "Epic",
  gog: "GOG",
};

export const VIEW_LABELS: Record<"all" | "installed" | "hidden", string> = {
  all: "All",
  installed: "Installed",
  hidden: "Hidden",
};

export const PLAY_LABEL = "Play";
export const RETRY_LABEL = "Retry";

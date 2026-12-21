import type { Platform } from "@/types/library";

export const PLATFORM_LABELS: Record<Platform, string> = {
  steam: "Steam",
  epic: "Epic",
  gog: "GOG",
  ubisoft: "Ubisoft Connect",
  ea: "EA app",
  battlenet: "Battle.net",
  xbox: "Xbox",
  amazon: "Amazon Games",
  itch: "itch.io",
  custom: "Your games",
};

export const VIEW_LABELS: Record<"all" | "installed" | "hidden", string> = {
  all: "All",
  installed: "Installed",
  hidden: "Archived",
};

export const PLAY_LABEL = "Play";
export const RETRY_LABEL = "Retry";

import type { IconName } from "@/types/common/icon";

export const LIBRARY_HEADING = "Library";
export const STORES_HEADING = "Stores";
export const NAV_LABEL = "Library views";

export const VIEW_ICONS: Record<"all" | "installed" | "hidden", IconName> = {
  all: "library",
  installed: "installed",
  hidden: "hidden",
};

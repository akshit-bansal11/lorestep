import type { IconName } from "@/types/common/icon";
import type { Overall, PartStatus } from "@/types/run-check";

export const RUN_CHECK_HEADING = "Will it run?";
export const RUN_CHECK_LOADING = "Checking this PC…";
export const RUN_CHECK_NEEDS_INFO =
  "This game's requirements are not known yet, so Codex cannot check them.";
export const RUN_CHECK_NOTE =
  "Codex compares memory, video memory, storage and Windows. It does not compare your CPU or graphics card; those are shown side by side.";
export const YOUR_PC_HEADING = "Your PC";
export const SHOW_DETAILS_LABEL = "Show the checks";
export const HIDE_DETAILS_LABEL = "Hide the checks";
export const NEED_LABEL = "Needs";
export const HAVE_LABEL = "You have";

export const OVERALL_VERDICTS: Record<Overall, { label: string; icon: IconName }> = {
  belowMinimum: { label: "Below minimum", icon: "close" },
  meetsMinimum: { label: "Meets minimum", icon: "check" },
  meetsRecommended: { label: "Meets recommended", icon: "check" },
  unknown: { label: "Cannot tell", icon: "help" },
};

export const PART_STATUS: Record<PartStatus, { label: string; icon: IconName }> = {
  pass: { label: "Pass", icon: "check" },
  fail: { label: "Below", icon: "close" },
  unknown: { label: "Unknown", icon: "help" },
  compare: { label: "Check", icon: "compare" },
};

export const TIER_LABELS = { minimum: "Minimum", recommended: "Recommended" } as const;

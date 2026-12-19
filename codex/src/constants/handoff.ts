import type { HandoffPlatform } from "@/types/library";

/** Stores with install and uninstall hand-offs (codex-core providers implement both). */
export const HANDOFF_PLATFORMS: readonly HandoffPlatform[] = ["steam", "epic", "gog"];

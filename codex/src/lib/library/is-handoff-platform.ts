import { HANDOFF_PLATFORMS } from "@/constants/handoff";
import type { HandoffPlatform, Platform } from "@/types/library";

/** True when Codex can hand install and uninstall to this store's own client. */
export function isHandoffPlatform(platform: Platform): platform is HandoffPlatform {
  return HANDOFF_PLATFORMS.some((store) => store === platform);
}

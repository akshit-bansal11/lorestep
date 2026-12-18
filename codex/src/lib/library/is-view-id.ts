import { PLATFORMS } from "@/constants/platforms";
import type { ViewId } from "@/types/library";

export function isViewId(value: string): value is ViewId {
  return (
    value === "all" ||
    value === "installed" ||
    value === "hidden" ||
    PLATFORMS.some((platform) => platform === value)
  );
}

import type { ViewId } from "@/types/library";

export function isViewId(value: string): value is ViewId {
  return (
    value === "all" ||
    value === "installed" ||
    value === "hidden" ||
    value === "steam" ||
    value === "epic" ||
    value === "gog"
  );
}

import { PLATFORM_LABELS, VIEW_LABELS } from "@/constants/labels";
import type { ViewId } from "@/types/library";

export function viewLabel(view: ViewId): string {
  return view === "all" || view === "installed" || view === "hidden"
    ? VIEW_LABELS[view]
    : PLATFORM_LABELS[view];
}

import Blank from "@/components/log/Blank";
import { LIBRARY_COPY } from "@/constants/log/copy";
import type { Entry } from "@/types/log/entry";
import { formatProgress } from "@/utils/log/format-progress";
import { isMediaKind } from "@/utils/log/media-kind";

/** A full bar for a completed title, else the tracked counters, else the placeholder. */
export default function ProgressCell({ entry }: { entry: Entry }) {
  if (entry.status === "completed") {
    return (
      <div
        aria-label={LIBRARY_COPY.complete}
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={100}
        className="h-1.5 w-20 rounded-full bg-raise"
        role="progressbar"
      >
        <div className="h-full w-full rounded-full bg-status-completed" />
      </div>
    );
  }
  const text = isMediaKind(entry.kind) ? formatProgress(entry.kind, entry.progress) : "";
  return text === "" ? <Blank /> : <>{text}</>;
}

"use client";

import RatingStars from "@/components/log/cells/RatingStars";
import { LIBRARY_COPY } from "@/constants/log/copy";
import type { Entry } from "@/types/log/entry";
import type { LocalPatch } from "@/types/log/library";

interface RatingEditCellProps {
  entry: Entry;
  onSave: (entry: Entry, patch: LocalPatch) => void;
  size?: "sm" | "md";
  className?: string;
}

/** Inline rating: five clickable stars, half steps, over the stored 1 to 10. */
export default function RatingEditCell({
  entry,
  onSave,
  size = "sm",
  className,
}: RatingEditCellProps) {
  return (
    <RatingStars
      className={className}
      label={LIBRARY_COPY.cells.rating.replace("{title}", entry.title)}
      onChange={(rating) => {
        if (rating !== entry.rating) onSave(entry, { rating });
      }}
      size={size}
      value={entry.rating}
    />
  );
}

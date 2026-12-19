"use client";

import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { NUM_CLASS } from "@/constants/canon/ui";
import { LIBRARY_COPY } from "@/constants/log/copy";
import { RATING_MAX, RATING_MIN } from "@/constants/log/entries";
import { SELECT_NONE_VALUE } from "@/constants/ui/select";
import type { Entry } from "@/types/log/entry";
import type { LocalPatch } from "@/types/log/library";
import { cn } from "@/utils/cn";

interface RatingEditCellProps {
  entry: Entry;
  onSave: (entry: Entry, patch: LocalPatch) => void;
  size?: "sm" | "md";
  className?: string;
}

const RATINGS = Array.from(
  { length: RATING_MAX - RATING_MIN + 1 },
  (_, index) => RATING_MIN + index,
);

/** Inline 1-to-10 rating picker backed by Radix select. */
export default function RatingEditCell({
  entry,
  onSave,
  size = "sm",
  className,
}: RatingEditCellProps) {
  const value = entry.rating === null ? SELECT_NONE_VALUE : String(entry.rating);

  function handleValueChange(next: string) {
    if (next === SELECT_NONE_VALUE) {
      if (entry.rating !== null) onSave(entry, { rating: null });
      return;
    }
    const parsed = Number(next);
    if (!Number.isInteger(parsed) || parsed < RATING_MIN || parsed > RATING_MAX) return;
    if (parsed === entry.rating) return;
    onSave(entry, { rating: parsed });
  }

  return (
    <Select onValueChange={handleValueChange} value={value}>
      <SelectTrigger
        aria-label={LIBRARY_COPY.cells.rating.replace("{title}", entry.title)}
        className={cn(NUM_CLASS, className)}
        size={size}
      >
        {entry.rating === null ? "—" : `${entry.rating}/10`}
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={SELECT_NONE_VALUE}>No rating</SelectItem>
        {RATINGS.map((rating) => (
          <SelectItem key={rating} value={String(rating)}>
            {rating}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

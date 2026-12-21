"use client";

import { useId, useState } from "react";
import {
  STAR_COUNT,
  STAR_FILL_WIDTH,
  STAR_PATH,
  STAR_SIZE_CLASS,
} from "@/constants/log/rating-stars";
import { cn } from "@/utils/cn";
import { starFill, starSteps, starsText } from "@/utils/log/rating-stars";

interface RatingStarsProps {
  /** The stored rating, 1 to 10 (half a star per step), or null for none. */
  value: number | null;
  /** The group's accessible name, e.g. "Rating of Dune". */
  label: string;
  /** `null` clears the rating. */
  onChange: (value: number | null) => void;
  size?: "sm" | "md";
  className?: string;
}

const STARS = Array.from({ length: STAR_COUNT }, (_, index) => index + 1);

function Star({ fill, size }: { fill: "empty" | "half" | "full"; size: "sm" | "md" }) {
  const box = cn(STAR_SIZE_CLASS[size], "max-w-none shrink-0");
  return (
    <>
      <svg
        aria-hidden="true"
        className={cn(box, "text-faint")}
        fill="none"
        focusable="false"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="2"
        viewBox="0 0 24 24"
      >
        <path d={STAR_PATH} />
      </svg>
      <span
        className={cn(
          "absolute inset-y-0 left-0 overflow-hidden text-accent",
          STAR_FILL_WIDTH[fill],
        )}
      >
        <svg
          aria-hidden="true"
          className={box}
          fill="currentColor"
          focusable="false"
          stroke="currentColor"
          strokeLinejoin="round"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path d={STAR_PATH} />
        </svg>
      </span>
    </>
  );
}

/**
 * Five stars that are the input: each is two native radios (its left half, its whole), so arrow keys
 * step by half a star and the group is one tab stop. Hover previews, a click sets, a click on the
 * current value clears. Empty reads as five muted outlines.
 */
export default function RatingStars({
  value,
  label,
  onChange,
  size = "sm",
  className,
}: RatingStarsProps) {
  const name = useId();
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? value;

  return (
    <fieldset
      className={cn("m-0 inline-flex min-w-0 items-center gap-0.5 border-0 p-0", className)}
    >
      <legend className="sr-only">{label}</legend>
      {STARS.map((star) => (
        <span className="relative inline-flex" key={star}>
          <Star fill={starFill(shown, star)} size={size} />
          {starSteps(star).map((step, index) => (
            <input
              aria-label={starsText(step)}
              checked={value === step}
              className={cn(
                "absolute inset-y-0 m-0 w-1/2 cursor-pointer appearance-none bg-transparent",
                index === 0 ? "left-0" : "right-0",
              )}
              key={step}
              name={name}
              onChange={() => onChange(step)}
              onClick={() => {
                if (value === step) onChange(null);
              }}
              onMouseEnter={() => setHover(step)}
              onMouseLeave={() => setHover(null)}
              type="radio"
              value={step}
            />
          ))}
        </span>
      ))}
    </fieldset>
  );
}

import { STAR_COUNT, STEPS_PER_STAR } from "@/constants/log/rating-stars";

export type StarFill = "empty" | "half" | "full";

/** How much of star `star` (1 to 5) a stored rating (1 to 10, half a star per step) fills. */
export function starFill(rating: number | null, star: number): StarFill {
  const steps = rating === null ? 0 : rating - (star - 1) * STEPS_PER_STAR;
  if (steps >= STEPS_PER_STAR) return "full";
  return steps === 1 ? "half" : "empty";
}

/** The stored ratings a star offers: its half, then its whole. */
export function starSteps(star: number): [number, number] {
  return [(star - 1) * STEPS_PER_STAR + 1, star * STEPS_PER_STAR];
}

/** "3.5 stars" for a stored 7; "1 star" for 2. */
export function starsText(rating: number): string {
  const stars = rating / STEPS_PER_STAR;
  return stars === 1 ? "1 star" : `${stars} stars`;
}

/** The ratings the control offers, lowest first. */
export const RATING_STEPS = Array.from({ length: STAR_COUNT }, (_, index) => index + 1).flatMap(
  starSteps,
);

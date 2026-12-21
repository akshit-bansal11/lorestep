import { NOT_RATED } from "@/constants/browse-copy";

const RATING_RE = /^(?:[1-9]|10)$/;

export function ratingOptions(): { value: string; label: string }[] {
  const options: { value: string; label: string }[] = [{ value: "", label: NOT_RATED }];
  for (let step = 1; step <= 10; step += 1) {
    const stars = step / 2;
    options.push({
      value: String(step),
      label: step === 2 ? "1 star" : `${stars} stars`,
    });
  }
  return options;
}

export function parseRating(value: string): number | null {
  if (!RATING_RE.test(value)) return null;
  return Number(value);
}

export type StarFill = "full" | "half" | "empty";

/** Five stars for the stored 1 to 10 half-step scale. */
export function starFills(rating: number | null): { slot: number; fill: StarFill }[] {
  const steps = rating ?? 0;
  return [1, 2, 3, 4, 5].map((slot) => {
    const left = steps - (slot - 1) * 2;
    return { slot, fill: left >= 2 ? "full" : left === 1 ? "half" : "empty" };
  });
}

export function ratingAriaLabel(rating: number | null): string {
  return rating === null ? NOT_RATED : `Rated ${rating} of 10`;
}

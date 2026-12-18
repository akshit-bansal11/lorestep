import { NOT_RATED } from "@/constants/browse-copy";

const RATING_RE = /^(?:[1-9]|10)$/;

export function formatRating(rating: number | null): string {
  if (rating === null) return "";
  return String(rating / 2);
}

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

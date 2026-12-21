const WORD = /[\p{L}\p{N}]+/gu;

/** Up to two initials for the text cover, e.g. "The Witcher 3" → "TW". */
export function monogram(title: string): string {
  const words = title.match(WORD) ?? [];
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0).toLocaleUpperCase())
    .join("");
}

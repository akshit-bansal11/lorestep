import { SIMILARITY_MIN } from "@/constants/log/duplicates";
import { normTitle } from "@/utils/log/norm-title";

const NUMERAL_TOKEN = /^(\d+|[ivxlcdm]+)$/;

function levenshtein(left: readonly string[], right: readonly string[]): number {
  if (left.length === 0) return right.length;
  if (right.length === 0) return left.length;

  let prev = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i++) {
    const curr = [i];
    const leftChar = left[i - 1];
    for (let j = 1; j <= right.length; j++) {
      const cost = leftChar === right[j - 1] ? 0 : 1;
      const del = (prev[j] ?? 0) + 1;
      const ins = (curr[j - 1] ?? 0) + 1;
      const sub = (prev[j - 1] ?? 0) + cost;
      curr.push(Math.min(del, ins, sub));
    }
    prev = curr;
  }
  return prev[right.length] ?? 0;
}

function levenshteinRatio(a: string, b: string): number {
  const left = [...a];
  const right = [...b];
  const maxLen = Math.max(left.length, right.length);
  if (maxLen === 0) return 0;
  // The ratio never exceeds this, so a pair below the threshold skips the quadratic distance.
  const bound = Math.min(left.length, right.length) / maxLen;
  if (bound < SIMILARITY_MIN) return bound;
  return 1 - levenshtein(left, right) / maxLen;
}

function extractNumerals(title: string): string[] {
  const norm = normTitle(title);
  if (norm === "") return [];
  return norm.split(" ").filter((token) => NUMERAL_TOKEN.test(token));
}

/** Max Levenshtein similarity across normalised titles with and without spaces (0 when both empty). */
export function similarity(left: string, right: string): number {
  const normLeft = normTitle(left);
  const normRight = normTitle(right);
  const compactLeft = normLeft.replace(/\s+/g, "");
  const compactRight = normRight.replace(/\s+/g, "");
  return Math.max(
    levenshteinRatio(normLeft, normRight),
    levenshteinRatio(compactLeft, compactRight),
  );
}

/** True when both titles have the exact same sequence of Arabic or Roman numeral tokens. */
export function sameNumerals(left: string, right: string): boolean {
  const leftNumerals = extractNumerals(left);
  const rightNumerals = extractNumerals(right);
  if (leftNumerals.length !== rightNumerals.length) return false;
  return leftNumerals.every((token, index) => token === rightNumerals[index]);
}

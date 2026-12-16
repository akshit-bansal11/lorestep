/**
 * `text` cut to at most `max` UTF-16 units without splitting a surrogate pair: a lone high
 * surrogate left at the cut is dropped, since Postgres rejects the unpaired half.
 */
export function truncate(text: string, max: number): string {
  const cut = text.slice(0, max);
  return /[\uD800-\uDBFF]$/.test(cut) ? cut.slice(0, -1) : cut;
}

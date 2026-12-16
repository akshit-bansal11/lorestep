/**
 * The index `delta` steps from `at` in a ring of `length`. `at` is -1 when nothing is selected
 * (the "every game" view): stepping back then lands on the last item and forward on the first,
 * rather than wrapping from -1 to the second-to-last.
 */
export function wrapIndex(at: number, delta: number, length: number): number {
  if (length === 0) return -1;
  if (at < 0) return delta < 0 ? length - 1 : 0;
  return (((at + delta) % length) + length) % length;
}

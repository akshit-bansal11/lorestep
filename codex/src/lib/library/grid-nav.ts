// Returns the index a navigation key moves to, or null when the key is not bound.
export function nextIndex(
  key: string,
  index: number,
  columns: number,
  pageRows: number,
  count: number,
): number | null {
  if (count <= 0) return null;
  const last = count - 1;
  const clamp = (value: number) => Math.min(Math.max(0, value), last);
  switch (key) {
    case "ArrowLeft":
      return clamp(index - 1);
    case "ArrowRight":
      return clamp(index + 1);
    case "ArrowUp":
      return clamp(index - columns);
    case "ArrowDown":
      return clamp(index + columns);
    case "PageUp":
      return clamp(index - columns * pageRows);
    case "PageDown":
      return clamp(index + columns * pageRows);
    case "Home":
      return 0;
    case "End":
      return last;
    default:
      return null;
  }
}

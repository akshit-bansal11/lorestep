/** Milliseconds, mirroring the --dur-* custom properties in globals.css. */
export const DURATION = {
  micro: 90,
  quick: 160,
  enter: 260,
  macro: 400,
} as const;

/** Rows rendered per chunk while a long list fills in behind the first paint. */
export const CHUNK_SIZE = 60;

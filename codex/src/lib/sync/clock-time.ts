/** An epoch ms instant as a local clock time, such as "2:05 PM" or "14:05". */
export const clockTime = (ms: number) =>
  new Date(ms).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

import type { Status } from "@/types/canon/user";

export const STATUSES = [
  { id: "playing", label: "Playing" },
  { id: "completed", label: "Completed" },
  { id: "own", label: "Own" },
  { id: "backlogged", label: "Backlogged" },
  { id: "wishlist", label: "Wishlist" },
  { id: "dropped", label: "Dropped" },
  { id: "trash", label: "Trash" },
] as const satisfies readonly { id: Status; label: string }[];

import type { z } from "zod";

import type { gameMarkSchema, syncMarkSchema } from "@/schemas/sync/push";
import type { SyncOp, SyncResult } from "@/types/sync/sync";

export type GameMark = z.infer<typeof gameMarkSchema>;

/** Any mark of a push body: streaming (extension) or game (Codex). */
export type PushMark = z.infer<typeof syncMarkSchema> | GameMark;

/** One of the caller's live game entries a mark could land on. Clocks are epoch ms. */
export interface GameCandidate {
  id: string;
  titleNorm: string;
  gameId: string | null;
  createdAt: number;
  status: string | null;
  statusAt: number | null;
  rating: number | null;
  ratingAt: number | null;
  playMinutes: number | null;
  playMinutesAt: number | null;
  notes: string;
  extSource: string | null;
  extId: string | null;
  imageUrl: string | null;
  startedAt: number | null;
  completedAt: number | null;
  repeatCount: number;
  shelf: string | null;
  device: string | null;
  storefront: string | null;
}

/** An `entry_links` row; `updatedAt` is epoch ms and orders a `removed` mark against it. */
export interface GameLink {
  platform: string;
  platformId: string;
  entryId: string;
  updatedAt: number;
}

/** A write the game planner asks for, on top of the ops the streaming planner shares. */
export type GameOp =
  | SyncOp
  | {
      type: "createGame";
      id: string;
      title: string;
      titleNorm: string;
      gameId: string | null;
      storefront: string;
      status: string | null;
      statusAt: number | null;
      rating: number | null;
      ratingAt: number | null;
      playMinutes: number | null;
      playMinutesAt: number | null;
      device: string | null;
    }
  | { type: "rating"; id: string; rating: number | null; at: number }
  | { type: "playMinutes"; id: string; minutes: number; at: number }
  | { type: "installed"; id: string }
  | { type: "gameId"; id: string; gameId: string }
  | { type: "drop"; id: string }
  | { type: "relink"; from: string; to: string }
  | {
      type: "mergeFields";
      id: string;
      extSource: string | null;
      extId: string | null;
      imageUrl: string | null;
      shelf: string | null;
      device: string | null;
      storefront: string | null;
      notes: string;
      repeatCount: number;
      startedAt: number | null;
      completedAt: number | null;
    }
  | { type: "repointList"; fromSource: string; fromId: string; toSource: string; toId: string }
  | { type: "unlink"; platform: string; platformId: string; entryId: string }
  | { type: "trash"; id: string }
  | { type: "untrash"; id: string };

export interface GamePlan {
  ops: GameOp[];
  results: SyncResult[];
  applied: number;
  skipped: number;
  creates: number;
}

import { ENTRY_LIMITS } from "@/constants/log/entries";
import { GAME_INSTALLED_DEVICE, GAME_STOREFRONT } from "@/constants/sync/game-sync";
import { SYNC_LIMITS } from "@/constants/sync/sync";
import type { GameCandidate, GameLink, GameMark, GameOp, GamePlan } from "@/types/sync/game-sync";
import type { SyncResult } from "@/types/sync/sync";
import { normTitle } from "@/utils/log/norm-title";
import { truncate } from "@/utils/truncate";

const keyOf = (platform: string, platformId: string) => `${platform}:${platformId}`;

const iso = (ms: number | null) => (ms === null ? null : new Date(ms).toISOString());

/** A field clock of null is older than any push (per-field last write wins). */
const newer = (at: number, clock: number | null) => clock === null || at > clock;

const resultOf = (mark: GameMark, entry: GameCandidate | undefined): SyncResult => ({
  platform: mark.platform,
  platformId: mark.platformId,
  entryId: entry?.id ?? null,
  status: entry?.status ?? null,
  statusAt: iso(entry?.statusAt ?? null),
});

/**
 * Folds `drop` into `keep` (the older entry): soft-deletes `drop` first, so a catalog `game_id`
 * moving between them never meets the unique index, moves its links, and lets each of its fields
 * win only when its clock is newer. Mutates the in-memory state and returns the survivor.
 */
function merge(
  a: GameCandidate,
  b: GameCandidate,
  live: Map<string, GameCandidate>,
  links: Map<string, { entryId: string; updatedAt: number }>,
  ops: GameOp[],
): GameCandidate {
  const [keep, drop] = a.createdAt <= b.createdAt ? [a, b] : [b, a];
  ops.push({ type: "drop", id: drop.id }, { type: "relink", from: drop.id, to: keep.id });
  if (keep.gameId === null && drop.gameId !== null) {
    ops.push({ type: "gameId", id: keep.id, gameId: drop.gameId });
    keep.gameId = drop.gameId;
  }
  const statusAt = drop.statusAt ?? drop.createdAt;
  if (drop.status !== null && newer(statusAt, keep.statusAt)) {
    ops.push({ type: "status", id: keep.id, status: drop.status, statusAt, remove: false });
    keep.status = drop.status;
    keep.statusAt = statusAt;
  }
  const ratingAt = drop.ratingAt ?? drop.createdAt;
  if (drop.rating !== null && newer(ratingAt, keep.ratingAt)) {
    ops.push({ type: "rating", id: keep.id, rating: drop.rating, at: ratingAt });
    keep.rating = drop.rating;
    keep.ratingAt = ratingAt;
  }
  const minutesAt = drop.playMinutesAt ?? drop.createdAt;
  if (drop.playMinutes !== null && newer(minutesAt, keep.playMinutesAt)) {
    ops.push({ type: "playMinutes", id: keep.id, minutes: drop.playMinutes, at: minutesAt });
    keep.playMinutes = drop.playMinutes;
    keep.playMinutesAt = minutesAt;
  }
  if (keep.notes === "" && drop.notes !== "") {
    ops.push({ type: "notes", id: keep.id, notes: drop.notes });
    keep.notes = drop.notes;
  }
  for (const link of links.values()) {
    if (link.entryId === drop.id) link.entryId = keep.id;
  }
  live.delete(drop.id);
  return keep;
}

/**
 * Pure Codex push planner: game marks in order against the caller's own links and live game
 * entries (both read owner-scoped by `push-games.ts`). `gameIds` maps `platform:platformId` to the
 * catalog `game_id` the server found for it. Per mark, first hit wins: (a) its link, (b) the live
 * entry holding that `game_id`, (c) exactly one live entry with the same `title_norm`, else (d)
 * create. Every mark links, and a mark with no optional field still creates the entry. Each field
 * (status, rating, play time) applies only when `at` beats that field's clock; a mark never
 * deletes an entry. `removed` drops only its own link and moves a linkless entry to the trash shelf.
 */
export function planGamePush(
  marks: readonly GameMark[],
  linkRows: readonly GameLink[],
  candidates: readonly GameCandidate[],
  gameIds: ReadonlyMap<string, string>,
  now: number,
  newId: () => string,
): GamePlan {
  const live = new Map(candidates.map((candidate) => [candidate.id, { ...candidate }]));
  const links = new Map(
    linkRows.map((link) => [
      keyOf(link.platform, link.platformId),
      { entryId: link.entryId, updatedAt: link.updatedAt },
    ]),
  );
  const plan: GamePlan = { ops: [], results: [], applied: 0, skipped: 0, creates: 0 };
  const { ops } = plan;

  for (const mark of marks) {
    const key = keyOf(mark.platform, mark.platformId);
    const at = Math.min(mark.at, now + SYNC_LIMITS.futureSkewMs);
    const link = links.get(key);

    if (mark.removed === true) {
      const linked = link === undefined ? undefined : live.get(link.entryId);
      if (link === undefined || at <= link.updatedAt) {
        plan.skipped += 1;
        plan.results.push(resultOf(mark, linked));
        continue;
      }
      links.delete(key);
      ops.push({
        type: "unlink",
        platform: mark.platform,
        platformId: mark.platformId,
        entryId: link.entryId,
      });
      const left = [...links.values()].some((other) => other.entryId === link.entryId);
      ops.push({ type: left ? "touch" : "trash", id: link.entryId });
      plan.applied += 1;
      plan.results.push(resultOf(mark, linked));
      continue;
    }

    const titleNorm = normTitle(mark.title);
    const gameId = gameIds.get(key) ?? null;
    let entry = link === undefined ? undefined : live.get(link.entryId);
    if (entry === undefined && gameId !== null) {
      entry = [...live.values()].find((candidate) => candidate.gameId === gameId);
    }
    if (entry === undefined && titleNorm !== "") {
      const hits = [...live.values()].filter(
        (candidate) =>
          candidate.titleNorm === titleNorm &&
          (gameId === null || candidate.gameId === null || candidate.gameId === gameId),
      );
      entry = hits.length === 1 ? hits[0] : undefined;
    }

    let changed = false;
    if (entry === undefined) {
      const status = mark.status ?? null;
      const rating = mark.rating ?? null;
      const playMinutes = mark.playMinutes ?? null;
      const title = truncate(mark.title, ENTRY_LIMITS.title);
      entry = {
        id: newId(),
        titleNorm,
        gameId,
        createdAt: now,
        status,
        statusAt: status === null ? null : at,
        rating,
        ratingAt: rating === null ? null : at,
        playMinutes,
        playMinutesAt: playMinutes === null ? null : at,
        notes: "",
        device: mark.installed === true ? GAME_INSTALLED_DEVICE : null,
        storefront: GAME_STOREFRONT[mark.platform],
      };
      live.set(entry.id, entry);
      ops.push({
        type: "createGame",
        id: entry.id,
        title,
        titleNorm,
        gameId,
        storefront: GAME_STOREFRONT[mark.platform],
        status: entry.status,
        statusAt: entry.statusAt,
        rating: entry.rating,
        ratingAt: entry.ratingAt,
        playMinutes: entry.playMinutes,
        playMinutesAt: entry.playMinutesAt,
        device: entry.device,
      });
      plan.creates += 1;
      changed = true;
    } else {
      if (gameId !== null && entry.gameId === null) {
        const holder = [...live.values()].find(
          (candidate) => candidate.gameId === gameId && candidate.id !== entry?.id,
        );
        if (holder === undefined) {
          ops.push({ type: "gameId", id: entry.id, gameId });
          entry.gameId = gameId;
        } else {
          entry = merge(entry, holder, live, links, ops);
        }
        changed = true;
      }
      if (mark.status !== undefined && newer(at, entry.statusAt)) {
        ops.push({
          type: "status",
          id: entry.id,
          status: mark.status,
          statusAt: at,
          remove: false,
        });
        entry.status = mark.status;
        entry.statusAt = at;
        changed = true;
      }
      if (mark.rating !== undefined && newer(at, entry.ratingAt)) {
        ops.push({ type: "rating", id: entry.id, rating: mark.rating, at });
        entry.rating = mark.rating;
        entry.ratingAt = at;
        changed = true;
      }
      if (mark.playMinutes !== undefined && newer(at, entry.playMinutesAt)) {
        ops.push({ type: "playMinutes", id: entry.id, minutes: mark.playMinutes, at });
        entry.playMinutes = mark.playMinutes;
        entry.playMinutesAt = at;
        changed = true;
      }
      if (mark.installed === true && entry.device === null) {
        ops.push({ type: "installed", id: entry.id });
        entry.device = GAME_INSTALLED_DEVICE;
        changed = true;
      }
    }

    if (changed) plan.applied += 1;
    else plan.skipped += 1;

    if (links.get(key)?.entryId !== entry.id) {
      links.set(key, { entryId: entry.id, updatedAt: at });
      ops.push({
        type: "link",
        platform: mark.platform,
        platformId: mark.platformId,
        entryId: entry.id,
        url: null,
        fresh: link === undefined,
      });
      // A new link alone still has to reach other devices through the pull cursor.
      if (!changed) ops.push({ type: "touch", id: entry.id });
    }

    plan.results.push(resultOf(mark, entry));
  }
  return plan;
}

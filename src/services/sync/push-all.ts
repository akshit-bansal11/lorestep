import { pushMarks } from "@/services/sync/push";
import { pushGameMarks } from "@/services/sync/push-games";
import type { GameMark, PushMark } from "@/types/sync/game-sync";
import type { PushOutcome, SyncMark } from "@/types/sync/sync";

const isGameMark = (mark: PushMark): mark is GameMark => mark.kind === "game";

/** Streaming marks first, then game marks; each side is its own batch (the platforms never meet). */
export async function pushAll(userId: string, marks: readonly PushMark[]): Promise<PushOutcome> {
  const game = marks.filter(isGameMark);
  const streaming = marks.filter((mark): mark is SyncMark => !isGameMark(mark));
  const outcomes: PushOutcome[] = [];
  if (streaming.length > 0) outcomes.push(await pushMarks(userId, streaming));
  if (game.length > 0) outcomes.push(await pushGameMarks(userId, game));
  return {
    applied: outcomes.reduce((sum, outcome) => sum + outcome.applied, 0),
    skipped: outcomes.reduce((sum, outcome) => sum + outcome.skipped, 0),
    results: outcomes.flatMap((outcome) => outcome.results),
  };
}

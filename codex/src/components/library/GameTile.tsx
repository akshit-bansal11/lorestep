import Icon from "@/components/common/Icon";
import { PLATFORM_LABELS } from "@/constants/labels";
import { INSTALLED_LABEL, NOT_INSTALLED_LABEL } from "@/constants/library-copy";
import { tileId } from "@/lib/library/tile-id";
import type { GameTileProps } from "@/types/library/components";
import CoverImage from "./CoverImage";

export default function GameTile({
  game,
  index,
  count,
  top,
  left,
  selected,
  tabbable,
  onSelect,
  onPlay,
  onKeyDown,
}: GameTileProps) {
  const installed = game.installDir !== null;
  const status = installed ? INSTALLED_LABEL : NOT_INSTALLED_LABEL;
  return (
    <li className="grid-item" style={{ top, left }} aria-setsize={count} aria-posinset={index + 1}>
      <button
        type="button"
        id={tileId(game.id)}
        className="tile"
        data-game-id={game.id}
        aria-current={selected ? "true" : undefined}
        tabIndex={tabbable ? 0 : -1}
        onClick={() => onSelect(game.id)}
        onDoubleClick={() => onPlay(game.id)}
        onKeyDown={(event) => onKeyDown(event, index)}
      >
        <span className="tile-cover">
          <CoverImage key={game.customCoverRev} game={game} />
          {/* The caption says "Not installed"; the chip repeats it for the eye only. */}
          {!installed && (
            <span className="tile-chip" aria-hidden="true">
              <Icon name="cloud" />
            </span>
          )}
        </span>
        <span className="tile-caption">
          <span className="tile-title">{game.title}</span>
          <span className="tile-meta">{`${PLATFORM_LABELS[game.platform]} · ${status}`}</span>
        </span>
      </button>
    </li>
  );
}

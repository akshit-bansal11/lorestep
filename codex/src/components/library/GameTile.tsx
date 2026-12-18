import { useState } from "react";
import { PLATFORM_LABELS } from "@/constants/labels";
import { NOT_INSTALLED_LABEL } from "@/constants/library-copy";
import { coverUrl } from "@/lib/library/cover-url";
import { tileId } from "@/lib/library/tile-id";
import type { GameTileProps } from "@/types/library/components";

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
  const [failed, setFailed] = useState(false);
  const url = coverUrl(game);
  const installed = game.installDir !== null;
  return (
    <li className="grid-item" style={{ top, left }} aria-setsize={count} aria-posinset={index + 1}>
      <button
        type="button"
        id={tileId(game.id)}
        className="tile"
        data-game-id={game.id}
        data-installed={installed}
        aria-current={selected ? "true" : undefined}
        tabIndex={tabbable ? 0 : -1}
        onClick={() => onSelect(game.id)}
        onDoubleClick={() => onPlay(game.id)}
        onKeyDown={(event) => onKeyDown(event, index)}
      >
        <span className="tile-cover">
          {url === null || failed ? (
            <span className="tile-placeholder">{game.title}</span>
          ) : (
            <img src={url} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
          )}
        </span>
        <span className="tile-caption">
          <span className="tile-title">{game.title}</span>
          <span className="tile-meta">
            {installed
              ? PLATFORM_LABELS[game.platform]
              : `${PLATFORM_LABELS[game.platform]} · ${NOT_INSTALLED_LABEL}`}
          </span>
        </span>
      </button>
    </li>
  );
}

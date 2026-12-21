import RatingStars from "@/components/library/RatingStars";
import { PLATFORM_LABELS } from "@/constants/labels";
import { INSTALLED_LABEL, NOT_INSTALLED_LABEL } from "@/constants/library-copy";
import { formatSize } from "@/lib/library/format-size";
import { tileId } from "@/lib/library/tile-id";
import type { GameRowProps } from "@/types/library/table";

export default function GameRow({
  game,
  index,
  selected,
  tabbable,
  onSelect,
  onPlay,
  onKeyDown,
}: GameRowProps) {
  const installed = game.installDir !== null;
  return (
    <tr aria-rowindex={index + 2} data-installed={installed} data-game-id={game.id}>
      <td className="col-title">
        <button
          type="button"
          id={tileId(game.id)}
          className="row-title"
          aria-current={selected ? "true" : undefined}
          tabIndex={tabbable ? 0 : -1}
          onClick={() => onSelect(game.id)}
          onDoubleClick={() => onPlay(game.id)}
          onKeyDown={(event) => onKeyDown(event, index)}
        >
          {game.title}
        </button>
      </td>
      <td className="col-platform">{PLATFORM_LABELS[game.platform]}</td>
      <td className="col-rating">
        <RatingStars rating={game.rating} />
      </td>
      <td className="col-size">{formatSize(game.sizeBytes)}</td>
      <td className="col-installed">{installed ? INSTALLED_LABEL : NOT_INSTALLED_LABEL}</td>
    </tr>
  );
}

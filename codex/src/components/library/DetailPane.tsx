import Icon from "@/components/common/Icon";
import { PLATFORM_LABELS } from "@/constants/labels";
import {
  CLOSE_DETAILS_LABEL,
  detailsLabel,
  INSTALLED_LABEL,
  NOT_INSTALLED_LABEL,
  notInstalledReason,
  STARTING_LABEL,
} from "@/constants/library-copy";
import { formatPlaytime } from "@/lib/library/format-playtime";
import { playLabel } from "@/lib/library/play-label";
import type { DetailPaneProps } from "@/types/library/components";
import CoverImage from "./CoverImage";
import PaneHero from "./PaneHero";

export default function DetailPane({
  game,
  launch,
  onPlay,
  onClose,
  error,
  children,
}: DetailPaneProps) {
  const installed = game.installDir !== null;
  const store = PLATFORM_LABELS[game.platform];
  const starting = launch.status === "launching" && launch.id === game.id;
  const launchFailure = launch.status === "failed" && launch.id === game.id ? launch.message : "";
  const playtime = formatPlaytime(game.playMinutesTotal, game.playMinutesToday);
  return (
    <aside className="detail-pane" aria-label={detailsLabel(game.title)}>
      <PaneHero key={`${game.id}-${game.customCoverRev}`} game={game} />
      <button
        type="button"
        className="button button-icon pane-close"
        aria-label={CLOSE_DETAILS_LABEL}
        title={CLOSE_DETAILS_LABEL}
        onClick={onClose}
      >
        <Icon name="close" />
      </button>
      <div className="pane-body">
        <div className="pane-identity">
          <span className="pane-cover">
            <CoverImage key={`${game.id}-${game.customCoverRev}`} game={game} />
          </span>
          <h2 className="pane-title selectable">{game.title}</h2>
        </div>
        <p className="pane-meta">
          <span className="store-chip">{store}</span>
          <span className="pane-status">
            <Icon name={installed ? "installed" : "cloud"} />
            {installed ? INSTALLED_LABEL : NOT_INSTALLED_LABEL}
          </span>
          {playtime && <span>{playtime}</span>}
        </p>
        <div className="pane-play">
          <button
            type="button"
            className="button button-primary"
            disabled={!installed}
            aria-disabled={starting ? true : undefined}
            onClick={() => {
              if (!starting) onPlay(game.id);
            }}
          >
            <Icon name="play" />
            {starting ? STARTING_LABEL : playLabel(game)}
          </button>
          {!installed && <p className="pane-reason">{notInstalledReason(store)}</p>}
        </div>
        <p role="alert" className="alert-text">
          {launchFailure || error}
        </p>
        {children}
      </div>
    </aside>
  );
}

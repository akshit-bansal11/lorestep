import { PLATFORM_LABELS, PLAY_LABEL } from "@/constants/labels";
import {
  INSTALLED_LABEL,
  NOT_INSTALLED_LABEL,
  SELECT_GAME_LABEL,
  STARTING_LABEL,
} from "@/constants/library-copy";
import type { ActionBarProps } from "@/types/library/components";

export default function ActionBar({ game, launch, onPlay, error = "", children }: ActionBarProps) {
  const installed = game !== null && game.installDir !== null;
  const starting = game !== null && launch.status === "launching" && launch.id === game.id;
  const launchFailure =
    game !== null && launch.status === "failed" && launch.id === game.id ? launch.message : "";
  const failure = launchFailure || error;
  const label = installed ? INSTALLED_LABEL : NOT_INSTALLED_LABEL;
  const status =
    game === null
      ? SELECT_GAME_LABEL
      : `${game.title} · ${PLATFORM_LABELS[game.platform]} · ${label}`;
  return (
    <footer className="action-bar">
      <p className="action-info selectable">{status}</p>
      {game !== null && (
        <button
          type="button"
          className="play-button"
          disabled={!installed}
          aria-disabled={starting ? true : undefined}
          onClick={() => {
            if (!starting) onPlay(game.id);
          }}
        >
          {starting ? STARTING_LABEL : PLAY_LABEL}
        </button>
      )}
      {children}
      {game !== null && !installed && <span className="action-reason">{NOT_INSTALLED_LABEL}</span>}
      <p role="alert" className="action-error">
        {failure}
      </p>
    </footer>
  );
}

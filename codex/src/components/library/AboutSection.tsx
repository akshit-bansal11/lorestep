import {
  ABOUT_HEADING,
  CRITIC_RATING_LABEL,
  GENRES_LABEL,
  INFO_LOADING,
  INFO_NONE,
  THEMES_LABEL,
  USER_RATING_LABEL,
} from "@/constants/info-copy";
import { useGameInfo } from "@/hooks/info/use-game-info";
import { formatScore } from "@/lib/info/format-score";
import type { AboutSectionProps } from "@/types/info/components";
import InfoRow from "./InfoRow";

/** "About" in the detail pane: Lorestep's summary, genres, themes and ratings for the game. */
export default function AboutSection({ game }: AboutSectionProps) {
  const state = useGameInfo(game.id);
  const info = state.status === "ready" ? state.value : null;
  const { critic, user, source } = info?.ratings ?? { critic: null, user: null, source: null };
  return (
    <section className="info-section" aria-label={ABOUT_HEADING}>
      <h3 className="pane-heading">{ABOUT_HEADING}</h3>
      {state.status === "loading" && <p className="pane-reason">{INFO_LOADING}</p>}
      {state.status === "failed" && (
        <p role="alert" className="alert-text">
          {state.message}
        </p>
      )}
      {state.status === "ready" && info === null && <p className="pane-reason">{INFO_NONE}</p>}
      {info?.summary && <p className="info-summary selectable">{info.summary}</p>}
      {info && (
        <dl className="info-list">
          {info.genres.length > 0 && (
            <InfoRow label={GENRES_LABEL}>{info.genres.join(", ")}</InfoRow>
          )}
          {info.themes.length > 0 && (
            <InfoRow label={THEMES_LABEL}>{info.themes.join(", ")}</InfoRow>
          )}
          {critic !== null && (
            <InfoRow label={CRITIC_RATING_LABEL}>{formatScore(critic, source)}</InfoRow>
          )}
          {user !== null && (
            <InfoRow label={USER_RATING_LABEL}>{formatScore(user, source)}</InfoRow>
          )}
        </dl>
      )}
    </section>
  );
}

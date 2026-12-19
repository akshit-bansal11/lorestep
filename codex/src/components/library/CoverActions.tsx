import { useState } from "react";
import { CHANGE_COVER_LABEL, RESET_COVER_LABEL } from "@/constants/cover-copy";
import type { CoverActionsProps } from "@/types/library/game-actions";

/** Picks the user's own cover for any game, or goes back to the store's. */
export default function CoverActions({ game, onChange, onReset }: CoverActionsProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function run(action: (id: number) => Promise<string | null>) {
    setPending(true);
    setError((await action(game.id)) ?? "");
    setPending(false);
  }

  return (
    <div className="pane-field">
      <div className="pane-row">
        <button type="button" className="button" disabled={pending} onClick={() => run(onChange)}>
          {CHANGE_COVER_LABEL}
        </button>
        <button
          type="button"
          className="button"
          disabled={pending || game.customCoverPath === null}
          onClick={() => run(onReset)}
        >
          {RESET_COVER_LABEL}
        </button>
      </div>
      <p role="alert" className="alert-text">
        {error}
      </p>
    </div>
  );
}

import { useState } from "react";
import { HIDE_LABEL, UNHIDE_LABEL } from "@/constants/browse-copy";
import type { HideButtonProps } from "@/types/library/game-actions";

export default function HideButton({ game, onToggle }: HideButtonProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <>
      <button
        type="button"
        className="game-action-button"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setError((await onToggle(game.id, !game.hidden)) ?? "");
          setPending(false);
        }}
      >
        {game.hidden ? UNHIDE_LABEL : HIDE_LABEL}
      </button>
      <p role="alert" className="game-action-error">
        {error}
      </p>
    </>
  );
}

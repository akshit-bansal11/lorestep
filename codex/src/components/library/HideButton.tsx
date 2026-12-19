import { useState } from "react";
import Icon from "@/components/common/Icon";
import { HIDE_LABEL, UNHIDE_LABEL } from "@/constants/browse-copy";
import type { HideButtonProps } from "@/types/library/game-actions";

export default function HideButton({ game, onToggle }: HideButtonProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="pane-field">
      <button
        type="button"
        className="button"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setError((await onToggle(game.id, !game.hidden)) ?? "");
          setPending(false);
        }}
      >
        <Icon name={game.hidden ? "visible" : "hidden"} />
        {game.hidden ? UNHIDE_LABEL : HIDE_LABEL}
      </button>
      <p role="alert" className="alert-text">
        {error}
      </p>
    </div>
  );
}

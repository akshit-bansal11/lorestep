import { EDIT_GAME_LABEL, REMOVE_GAME_LABEL } from "@/constants/custom-copy";
import type { CustomGameActionsProps } from "@/types/library/custom";

/** Detail-pane buttons for a hand-added game. */
export default function CustomGameActions({ game, onEdit, onRemove }: CustomGameActionsProps) {
  return (
    <div className="pane-row">
      <button type="button" className="button" onClick={() => onEdit(game.id)}>
        {EDIT_GAME_LABEL}
      </button>
      <button type="button" className="button" onClick={() => onRemove(game.id)}>
        {REMOVE_GAME_LABEL}
      </button>
    </div>
  );
}

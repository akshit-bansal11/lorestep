import { hiddenNotice, UNDO_LABEL } from "@/constants/browse-copy";
import type { HiddenNoticeProps } from "@/types/library/game-actions";

export default function HiddenNotice({ title, onUndo }: HiddenNoticeProps) {
  return (
    <p role="status" className="game-action-notice">
      {hiddenNotice(title)}{" "}
      <button type="button" className="game-action-button" onClick={onUndo}>
        {UNDO_LABEL}
      </button>
    </p>
  );
}

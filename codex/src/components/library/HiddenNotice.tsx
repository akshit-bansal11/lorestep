import { hiddenNotice, UNDO_LABEL } from "@/constants/browse-copy";
import type { HiddenNoticeProps } from "@/types/library/game-actions";

export default function HiddenNotice({ title, onUndo }: HiddenNoticeProps) {
  return (
    <p role="status" className="toast">
      <span>{hiddenNotice(title)}</span>
      <button type="button" className="button" onClick={onUndo}>
        {UNDO_LABEL}
      </button>
    </p>
  );
}

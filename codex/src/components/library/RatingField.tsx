import { useEffect, useRef, useState } from "react";
import RatingSelect from "@/components/library/RatingSelect";
import RatingStars from "@/components/library/RatingStars";
import { CHANGE_RATING_LABEL, RATING_LABEL } from "@/constants/browse-copy";
import { ratingAriaLabel } from "@/lib/library/rating";
import type { RatingSelectProps } from "@/types/library/game-actions";

/** Stars until clicked; then the editor, closed again by a choice, Escape or blur. */
export default function RatingField({ game, onChange }: RatingSelectProps) {
  const [editing, setEditing] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const editor = useRef<HTMLDivElement>(null);
  const wasEditing = useRef(false);
  useEffect(() => {
    if (editing) editor.current?.querySelector("select")?.focus();
    else if (wasEditing.current) button.current?.focus();
    wasEditing.current = editing;
  }, [editing]);
  if (editing) {
    return (
      <div ref={editor}>
        <RatingSelect
          onClose={() => setEditing(false)}
          game={game}
          onChange={async (id, rating) => {
            const message = await onChange(id, rating);
            if (message === null) setEditing(false);
            return message;
          }}
        />
      </div>
    );
  }
  return (
    <div className="pane-field">
      <span className="pane-field-label">{RATING_LABEL}</span>
      <button
        ref={button}
        type="button"
        className="stars-button"
        aria-label={`${CHANGE_RATING_LABEL}, ${ratingAriaLabel(game.rating)}`}
        onClick={() => setEditing(true)}
      >
        <RatingStars rating={game.rating} />
      </button>
    </div>
  );
}

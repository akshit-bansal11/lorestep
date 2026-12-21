import { useState } from "react";
import { RATING_LABEL } from "@/constants/browse-copy";
import { parseRating, ratingOptions } from "@/lib/library/rating";
import type { RatingSelectProps } from "@/types/library/game-actions";

export default function RatingSelect({ game, onChange, onClose }: RatingSelectProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="pane-field">
      <label className="pane-field-label">
        {RATING_LABEL}
        <select
          className="select"
          value={game.rating === null ? "" : String(game.rating)}
          disabled={pending}
          onBlur={onClose}
          onKeyDown={(event) => {
            if (event.key === "Escape") onClose?.();
          }}
          onChange={async (event) => {
            setPending(true);
            setError((await onChange(game.id, parseRating(event.target.value))) ?? "");
            setPending(false);
          }}
        >
          {ratingOptions().map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <p role="alert" className="alert-text">
        {error}
      </p>
    </div>
  );
}

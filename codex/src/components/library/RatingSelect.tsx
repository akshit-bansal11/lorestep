import { useState } from "react";
import { RATING_LABEL } from "@/constants/browse-copy";
import { parseRating, ratingOptions } from "@/lib/library/rating";
import type { RatingSelectProps } from "@/types/library/game-actions";

export default function RatingSelect({ game, onChange }: RatingSelectProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <>
      <label className="game-action-field">
        {RATING_LABEL}
        <select
          value={game.rating === null ? "" : String(game.rating)}
          disabled={pending}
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
      <p role="alert" className="game-action-error">
        {error}
      </p>
    </>
  );
}

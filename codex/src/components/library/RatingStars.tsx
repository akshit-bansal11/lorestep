import { ratingAriaLabel, starFills } from "@/lib/library/rating";
import type { RatingStarsProps } from "@/types/library/game-actions";

/** Read-only stars for the stored rating; the glyphs are decoration, the label speaks. */
export default function RatingStars({ rating }: RatingStarsProps) {
  return (
    <span className="stars" role="img" aria-label={ratingAriaLabel(rating)}>
      {starFills(rating).map(({ slot, fill }) => (
        <span key={slot} className="star" data-fill={fill} aria-hidden="true">
          ★
        </span>
      ))}
    </span>
  );
}

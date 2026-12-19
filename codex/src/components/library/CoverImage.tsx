import { useState } from "react";
import { assetUrl } from "@/lib/ipc/asset";
import { coverSources } from "@/lib/library/cover-url";
import type { CoverImageProps } from "@/types/library/art";
import CoverPlaceholder from "./CoverPlaceholder";

/** Tries each cover source in turn; when all fail, shows the text cover. Key it by game id. */
export default function CoverImage({ game }: CoverImageProps) {
  const [attempt, setAttempt] = useState(0);
  const src = coverSources(game, assetUrl)[attempt];
  if (src === undefined) return <CoverPlaceholder title={game.title} />;
  return (
    <img
      className="cover-image"
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setAttempt(attempt + 1)}
    />
  );
}

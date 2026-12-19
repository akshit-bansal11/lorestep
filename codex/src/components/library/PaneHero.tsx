import { useState } from "react";
import { assetUrl } from "@/lib/ipc/asset";
import { heroSources } from "@/lib/library/hero-sources";
import type { PaneHeroProps } from "@/types/library/art";

/** Wide art behind the pane header; a blurred cover stands in when there is no hero. */
export default function PaneHero({ game }: PaneHeroProps) {
  const [attempt, setAttempt] = useState(0);
  const source = heroSources(game, assetUrl)[attempt];
  return (
    <div className="pane-hero" aria-hidden="true">
      {source && (
        <img
          className="pane-hero-image"
          src={source.url}
          alt=""
          decoding="async"
          draggable={false}
          data-blurred={source.blurred}
          onError={() => setAttempt(attempt + 1)}
        />
      )}
    </div>
  );
}

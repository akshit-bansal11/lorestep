import type { ReactElement } from "react";
import { TILE_SIZE_LABEL } from "@/constants/browse-copy";
import { TILE_LEVEL_MAX, TILE_LEVEL_MIN } from "@/constants/grid";
import type { TileSizeSliderProps } from "@/types/library/browse-bar";

export default function TileSizeSlider({ level, onChange }: TileSizeSliderProps): ReactElement {
  return (
    <label className="command-field">
      <span className="command-field-label">{TILE_SIZE_LABEL}</span>
      <input
        type="range"
        className="tile-size-input"
        min={TILE_LEVEL_MIN}
        max={TILE_LEVEL_MAX}
        step={1}
        value={level}
        aria-keyshortcuts="Control+= Control+-"
        aria-valuetext={`Level ${level} of ${TILE_LEVEL_MAX}`}
        onChange={(event) => onChange(Number(event.currentTarget.value))}
      />
      <span className="tile-size-value" aria-hidden="true">
        {level}
      </span>
    </label>
  );
}

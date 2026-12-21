import type { ReactElement } from "react";
import Icon from "@/components/common/Icon";
import { LAYOUT_LEGEND, TABLE_LABEL, TILES_LABEL } from "@/constants/browse-copy";
import type { LayoutToggleProps } from "@/types/library/browse-bar";

export default function LayoutToggle({ layout, onChange }: LayoutToggleProps): ReactElement {
  return (
    <fieldset className="segmented">
      <legend className="visually-hidden">{LAYOUT_LEGEND}</legend>
      <button
        type="button"
        className="segmented-button"
        aria-pressed={layout === "tiles"}
        aria-keyshortcuts="Control+1"
        title={`${TILES_LABEL} (Ctrl+1)`}
        onClick={() => onChange("tiles")}
      >
        <Icon name="tiles" />
        {TILES_LABEL}
      </button>
      <button
        type="button"
        className="segmented-button"
        aria-pressed={layout === "table"}
        aria-keyshortcuts="Control+2"
        title={`${TABLE_LABEL} (Ctrl+2)`}
        onClick={() => onChange("table")}
      >
        <Icon name="table" />
        {TABLE_LABEL}
      </button>
    </fieldset>
  );
}

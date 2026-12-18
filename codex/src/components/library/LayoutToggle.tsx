import type { ReactElement } from "react";
import { LAYOUT_LEGEND, TABLE_LABEL, TILES_LABEL } from "@/constants/browse-copy";
import type { LayoutToggleProps } from "@/types/library/browse-bar";

export default function LayoutToggle({ layout, onChange }: LayoutToggleProps): ReactElement {
  return (
    <fieldset className="layout-toggle">
      <legend className="visually-hidden">{LAYOUT_LEGEND}</legend>
      <button
        type="button"
        className="layout-toggle-button"
        aria-pressed={layout === "tiles"}
        aria-keyshortcuts="Control+1"
        onClick={() => onChange("tiles")}
      >
        {TILES_LABEL}
      </button>
      <button
        type="button"
        className="layout-toggle-button"
        aria-pressed={layout === "table"}
        aria-keyshortcuts="Control+2"
        onClick={() => onChange("table")}
      >
        {TABLE_LABEL}
      </button>
    </fieldset>
  );
}

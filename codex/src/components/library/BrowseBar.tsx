import type { ReactElement } from "react";
import LayoutToggle from "@/components/library/LayoutToggle";
import TileSizeSlider from "@/components/library/TileSizeSlider";
import type { BrowseBarProps } from "@/types/library/browse-bar";

export default function BrowseBar({
  layout,
  tileLevel,
  onLayoutChange,
  onTileLevelChange,
}: BrowseBarProps): ReactElement {
  return (
    <div className="browse-bar">
      <LayoutToggle layout={layout} onChange={onLayoutChange} />
      {layout === "tiles" && <TileSizeSlider level={tileLevel} onChange={onTileLevelChange} />}
    </div>
  );
}

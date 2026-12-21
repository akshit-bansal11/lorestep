import type { ScreenChip } from "@/types/canon/screen-view";

/** The default chip on every combined order: the main story line, then the optional rest. */
export const RECOMMENDED_CHIP_ID = "recommended";

const RECOMMENDED: ScreenChip = { id: RECOMMENDED_CHIP_ID, label: "Recommended", continuities: [] };

/** Chips per franchise id. A franchise absent here renders as a plain timeline. */
export const SCREEN_CHIPS: Readonly<Record<string, readonly ScreenChip[]>> = {
  marvel: [
    RECOMMENDED,
    { id: "mcu", label: "MCU", continuities: ["mcu"] },
    { id: "complete", label: "Complete Marvel", continuities: null },
    {
      id: "tv",
      label: "Netflix / ABC / Hulu",
      continuities: ["netflix", "abc", "hulu", "freeform"],
    },
    { id: "sony-fox", label: "Sony and Fox", continuities: ["sony", "fox", "marvel-other"] },
  ],
  dc: [
    RECOMMENDED,
    { id: "dceu", label: "DCEU", continuities: ["dceu"] },
    { id: "dcu", label: "DCU", continuities: ["dcu"] },
    { id: "dcau", label: "DCAU", continuities: ["dcau"] },
    { id: "arrowverse", label: "Arrowverse", continuities: ["arrowverse"] },
    { id: "all", label: "ALL", continuities: null },
  ],
};

/** Query parameter holding the chip, so a filtered order can be shared. */
export const VIEW_PARAM = "view";

/** Query parameter that turns a mixed list into one section per continuity. */
export const GROUP_PARAM = "group";

/**
 * A franchise whose Recommended list is several connected stories, not one line: DC. One section
 * per universe, in the release order of each universe's first title, rows by continuity then
 * story order. A franchise absent here gets one flat list in story order (Marvel).
 */
export const RECOMMENDED_SECTIONS: Readonly<
  Record<string, readonly { id: string; label: string; continuities: readonly string[] }[]>
> = {
  dc: [
    { id: "dcau", label: "DCAU", continuities: ["dcau"] },
    { id: "arrowverse", label: "Arrowverse", continuities: ["arrowverse"] },
    { id: "dcamu", label: "DC Animated Movies", continuities: ["dcamu"] },
    { id: "dcu", label: "DCU, with DCEU carry-overs", continuities: ["dceu", "dcu"] },
  ],
};

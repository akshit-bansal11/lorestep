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
    { id: "dcau", label: "DCAU", continuities: ["dcau", "dcamu"] },
    { id: "arrowverse", label: "Arrowverse", continuities: ["arrowverse"] },
    { id: "all", label: "ALL", continuities: null },
  ],
};

/** Query parameter holding the chip, so a filtered order can be shared. */
export const VIEW_PARAM = "view";

/** Query parameter that turns a mixed list into one section per continuity. */
export const GROUP_PARAM = "group";

import type { ScreenChip } from "@/types/canon/screen-view";

/** Chips per franchise id, the default first. A franchise absent here renders as a plain timeline. */
export const SCREEN_CHIPS: Readonly<Record<string, readonly ScreenChip[]>> = {
  marvel: [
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
    { id: "all", label: "ALL", continuities: null },
    { id: "dceu", label: "DCEU", continuities: ["dceu"] },
    { id: "dcu", label: "DCU", continuities: ["dcu"] },
    { id: "dcau", label: "DCAU", continuities: ["dcau"] },
    { id: "arrowverse", label: "Arrowverse", continuities: ["arrowverse"] },
  ],
};

/** Query parameter holding the chip, so an old or shared link opens on it. */
export const VIEW_PARAM = "view";

/** Query parameter that turns a mixed list into one section per continuity. */
export const GROUP_PARAM = "group";

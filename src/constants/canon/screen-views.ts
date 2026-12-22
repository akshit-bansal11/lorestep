import type { ScreenChip, ScreenGrouping } from "@/types/canon/screen-view";

const BY_YEAR: ScreenGrouping = { kind: "year", label: "Group by year", defaultOn: true };

/** Chips per franchise id, the default first. A franchise absent here renders as a plain timeline. */
export const SCREEN_CHIPS: Readonly<Record<string, readonly ScreenChip[]>> = {
  marvel: [
    {
      id: "mcu",
      label: "MCU",
      continuities: ["mcu"],
      grouping: { kind: "phase", label: "Group by phase", defaultOn: false },
    },
    { id: "complete", label: "Complete Marvel", continuities: null, grouping: BY_YEAR },
    {
      id: "tv",
      label: "Netflix, ABC, Hulu and Freeform",
      continuities: ["netflix", "abc", "hulu", "freeform"],
      grouping: { kind: "platform", label: "Group by platform", defaultOn: false },
    },
    {
      id: "animation",
      label: "Marvel Animation",
      continuities: ["marvel-animation"],
      // Animated titles the MCU list also holds.
      entryIds: [
        "eyes-of-wakanda",
        "i-am-groot-season-1",
        "i-am-groot-season-2",
        "what-if-season-1",
        "what-if-season-2",
        "what-if-season-3",
        "marvel-zombies",
      ],
    },
    {
      id: "sony-fox",
      label: "Sony, Fox and other studios",
      // `marvel-other` is what a catalog seeded before the re-sort still holds.
      continuities: ["sony", "fox", "other-studios", "marvel-other"],
      grouping: { kind: "studio", label: "Group by studio", defaultOn: false },
    },
  ],
  dc: [
    { id: "all", label: "All", continuities: null, grouping: BY_YEAR },
    { id: "dceu", label: "DCEU", continuities: ["dceu"] },
    { id: "dcu", label: "DCU", continuities: ["dcu"] },
    { id: "dcau", label: "DCAU", continuities: ["dcau"] },
    { id: "arrowverse", label: "Arrowverse", continuities: ["arrowverse"] },
  ],
};

/** Query parameter holding the chip, so an old or shared link opens on it. */
export const VIEW_PARAM = "view";

/** Query parameter that turns a chip's grouping on; `off` turns it off. */
export const GROUP_PARAM = "group";

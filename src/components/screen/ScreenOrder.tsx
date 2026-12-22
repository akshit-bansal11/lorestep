"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import ScreenChips from "@/components/screen/ScreenChips";
import Timeline from "@/components/timeline/Timeline";
import { GROUP_PARAM, VIEW_PARAM } from "@/constants/canon/screen-views";
import { PROSE_CLASS } from "@/constants/canon/ui";
import type { ScreenFranchise } from "@/types/canon/screen";
import type { ScreenChip } from "@/types/canon/screen-view";
import type { RowStories, TitleRowMedia } from "@/types/titles/title";
import { buildScreenView, chipCount, resolveChip } from "@/utils/canon/screen-view";
import { screenEntryCardInfo } from "@/utils/titles/screen-card-info";

interface ScreenOrderProps {
  franchise: ScreenFranchise;
  chips: readonly ScreenChip[];
  /** Poster and provider ref by entry id; the rest of each card is read off `franchise`. */
  media?: Readonly<Record<string, TitleRowMedia>>;
  stories?: RowStories;
}

/** The address is read, never written, so there is nothing to subscribe to. */
const subscribe = () => () => {};

/** A combined order (Marvel, DC): filter chips over one timeline, switched in place. */
export default function ScreenOrder({ franchise, chips, media, stories }: ScreenOrderProps) {
  const cards = useMemo(
    () =>
      Object.fromEntries(
        franchise.entries.flatMap((entry) => {
          const row = media?.[entry.id];
          return row === undefined
            ? []
            : [[entry.id, { info: screenEntryCardInfo(entry, row.ref), poster: row.poster }]];
        }),
      ),
    [franchise, media],
  );
  const [chosen, setChosen] = useState<{ chipId: string; grouped: boolean } | null>(null);
  // The prerendered HTML holds the default view (the server snapshot); after hydration an old or
  // shared link's `?view=` applies, with no mismatch and no request.
  const search = useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => "",
  );

  // A `#row` link into a view other than the default has its row only now.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (search !== "" && id !== "") document.getElementById(id)?.scrollIntoView();
  }, [search]);

  const params = new URLSearchParams(search);
  const chip = resolveChip(chips, chosen?.chipId ?? params.get(VIEW_PARAM));
  const { grouping } = chip;
  const param = params.get(GROUP_PARAM);
  const grouped =
    grouping !== undefined &&
    (chosen?.grouped ?? (param === null ? grouping.defaultOn : param !== "off"));
  const blocks = buildScreenView(franchise, chip, grouped, stories);

  return (
    <div className="flex flex-col gap-7">
      <ScreenChips
        chips={chips.map((item) => ({
          id: item.id,
          label: item.label,
          count: chipCount(franchise, item),
        }))}
        grouped={grouped}
        onChange={(chipId) =>
          setChosen({ chipId, grouped: resolveChip(chips, chipId).grouping?.defaultOn === true })
        }
        groupLabel={grouping?.label}
        onGroupedChange={(on) => setChosen({ chipId: chip.id, grouped: on })}
        value={chip.id}
      />
      {blocks.length === 0 ? (
        <p className={PROSE_CLASS} role="status">
          {chip.label} has no titles yet; it is being researched.
        </p>
      ) : (
        <Timeline blocks={blocks} cards={cards} />
      )}
    </div>
  );
}

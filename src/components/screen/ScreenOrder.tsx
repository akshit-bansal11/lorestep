"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import ScreenChips from "@/components/screen/ScreenChips";
import Timeline from "@/components/timeline/Timeline";
import { GROUP_PARAM, VIEW_PARAM } from "@/constants/canon/screen-views";
import { PROSE_CLASS } from "@/constants/canon/ui";
import type { ScreenFranchise } from "@/types/canon/screen";
import type { ScreenChip } from "@/types/canon/screen-view";
import type { RowSynopses, TitleRowCard } from "@/types/titles/title";
import { buildScreenView, chipCount, isMixed, resolveChip } from "@/utils/canon/screen-view";

interface ScreenOrderProps {
  franchise: ScreenFranchise;
  chips: readonly ScreenChip[];
  cards?: Readonly<Record<string, TitleRowCard>>;
}

/** The address is read, never written, so there is nothing to subscribe to. */
const subscribe = () => () => {};

/** A combined order (Marvel, DC): filter chips over one timeline, switched in place. */
export default function ScreenOrder({ franchise, chips, cards, synopses }: ScreenOrderProps) {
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
  const mixed = isMixed(chip);
  const grouped = mixed && (chosen?.grouped ?? params.get(GROUP_PARAM) === "continuity");
  const blocks = buildScreenView(franchise, chip, grouped, synopses);

  return (
    <div className="flex flex-col gap-7">
      <ScreenChips
        chips={chips.map((item) => ({
          id: item.id,
          label: item.label,
          count: chipCount(franchise, item),
        }))}
        grouped={grouped}
        onChange={(chipId) => setChosen({ chipId, grouped: false })}
        onGroupedChange={mixed ? (on) => setChosen({ chipId: chip.id, grouped: on }) : undefined}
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

"use client";

import { useEffect, useState } from "react";
import ScreenChips from "@/components/screen/ScreenChips";
import Timeline from "@/components/timeline/Timeline";
import { GROUP_PARAM, VIEW_PARAM } from "@/constants/canon/screen-views";
import { PROSE_CLASS } from "@/constants/canon/ui";
import type { ScreenFranchise } from "@/types/canon/screen";
import type { ScreenChip } from "@/types/canon/screen-view";
import type { TitleRowCard } from "@/types/titles/title";
import { buildScreenView, chipCount, isMixed, resolveChip } from "@/utils/canon/screen-view";

interface ScreenOrderProps {
  franchise: ScreenFranchise;
  chips: readonly ScreenChip[];
  cards?: Readonly<Record<string, TitleRowCard>>;
}

/** A combined order (Marvel, DC): filter chips over one timeline, switched in place. */
export default function ScreenOrder({ franchise, chips, cards }: ScreenOrderProps) {
  const [chipId, setChipId] = useState<string | null>(null);
  const [wantsGroups, setWantsGroups] = useState(false);
  const [fromLink, setFromLink] = useState(false);

  // Read once, after mount: the prerendered HTML holds the default view, and an old or shared
  // link's `?view=` then applies without a hydration mismatch or a request.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setChipId(params.get(VIEW_PARAM));
    setWantsGroups(params.get(GROUP_PARAM) === "continuity");
    setFromLink(true);
  }, []);

  // A `#row` link into a view other than the default has its row only now.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (fromLink && id !== "") document.getElementById(id)?.scrollIntoView();
  }, [fromLink]);

  const chip = resolveChip(chips, chipId);
  const mixed = isMixed(chip);
  const grouped = mixed && wantsGroups;
  const blocks = buildScreenView(franchise, chip, grouped);

  return (
    <div className="flex flex-col gap-7">
      <ScreenChips
        chips={chips.map((item) => ({
          id: item.id,
          label: item.label,
          count: chipCount(franchise, item),
        }))}
        grouped={grouped}
        onChange={(id) => {
          setChipId(id);
          setWantsGroups(false);
        }}
        onGroupedChange={mixed ? setWantsGroups : undefined}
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

"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import ScreenChips from "@/components/screen/ScreenChips";
import Timeline from "@/components/timeline/Timeline";
import { GROUP_PARAM, RECOMMENDED_CHIP_ID, VIEW_PARAM } from "@/constants/canon/screen-views";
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

/** A combined order (Marvel, DC): filter chips over one timeline, the chip kept in `?view=`. */
export default function ScreenOrder({ franchise, chips, cards }: ScreenOrderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const chip = resolveChip(chips, params.get(VIEW_PARAM));
  const mixed = isMixed(chip);
  const grouped = mixed && params.get(GROUP_PARAM) === "continuity";
  const blocks = buildScreenView(franchise, chip, grouped);

  function go(update: (next: URLSearchParams) => void) {
    const next = new URLSearchParams(params.toString());
    update(next);
    const query = next.toString();
    // push, not replace: the back button steps through the views a reader tried.
    router.push(query === "" ? pathname : `${pathname}?${query}`, { scroll: false });
  }

  return (
    <div className="flex flex-col gap-7">
      <ScreenChips
        chips={chips.map((item) => ({
          id: item.id,
          label: item.label,
          count: chipCount(franchise.entries, item),
        }))}
        grouped={grouped}
        onChange={(id) =>
          go((next) => {
            if (id === RECOMMENDED_CHIP_ID) next.delete(VIEW_PARAM);
            else next.set(VIEW_PARAM, id);
            next.delete(GROUP_PARAM);
          })
        }
        onGroupedChange={
          mixed
            ? (on) =>
                go((next) => {
                  if (on) next.set(GROUP_PARAM, "continuity");
                  else next.delete(GROUP_PARAM);
                })
            : undefined
        }
        value={chip.id}
      />
      {blocks.length === 0 ? (
        <p className={PROSE_CLASS} role="status">
          {chip.id === RECOMMENDED_CHIP_ID
            ? "Recommended order is being researched."
            : `${chip.label} has no titles yet; it is being researched.`}
        </p>
      ) : (
        <Timeline blocks={blocks} cards={cards} />
      )}
    </div>
  );
}

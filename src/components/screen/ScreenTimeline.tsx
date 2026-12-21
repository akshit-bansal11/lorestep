import Timeline from "@/components/timeline/Timeline";
import type { ScreenFranchise } from "@/types/canon/screen";
import type { TitleRowCard } from "@/types/titles/title";
import { toScreenBlocks } from "@/utils/canon/to-screen-blocks";

interface ScreenTimelineProps {
  franchise: ScreenFranchise;
  cards?: Readonly<Record<string, TitleRowCard>>;
}

export default function ScreenTimeline({ franchise, cards }: ScreenTimelineProps) {
  return <Timeline blocks={toScreenBlocks(franchise)} cards={cards} />;
}

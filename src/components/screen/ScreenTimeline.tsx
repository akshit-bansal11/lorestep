import Timeline from "@/components/timeline/Timeline";
import type { ScreenFranchise } from "@/types/canon/screen";
import type { RowStories, TitleRowCard } from "@/types/titles/title";
import { toScreenBlocks } from "@/utils/canon/to-screen-blocks";

interface ScreenTimelineProps {
  franchise: ScreenFranchise;
  cards?: Readonly<Record<string, TitleRowCard>>;
  stories?: RowStories;
}

export default function ScreenTimeline({ franchise, cards, stories }: ScreenTimelineProps) {
  return <Timeline blocks={toScreenBlocks(franchise, { stories })} cards={cards} />;
}

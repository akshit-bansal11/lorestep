import Timeline from "@/components/timeline/Timeline";
import type { ScreenFranchise } from "@/types/canon/screen";
import { toScreenBlocks } from "@/utils/canon/to-screen-blocks";

interface ScreenTimelineProps {
  franchise: ScreenFranchise;
}

export default function ScreenTimeline({ franchise }: ScreenTimelineProps) {
  return <Timeline blocks={toScreenBlocks(franchise)} />;
}

import type { Game } from "@/types/library";
import type { Hardware, Overall, PartCheck, TierCheck } from "@/types/run-check";

export interface RunCheckSectionProps {
  game: Game;
}

export interface VerdictChipProps {
  overall: Overall;
}

export interface TierPartsProps {
  tier: TierCheck;
}

export interface PartRowProps {
  part: PartCheck;
}

export interface YourPcProps {
  hardware: Hardware;
}

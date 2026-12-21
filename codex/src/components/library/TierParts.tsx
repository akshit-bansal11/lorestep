import { TIER_LABELS } from "@/constants/run-check-copy";
import type { TierPartsProps } from "@/types/library/run-check";
import PartRow from "./PartRow";

export default function TierParts({ tier }: TierPartsProps) {
  return (
    <div className="check-tier">
      <h4 className="check-tier-heading">{TIER_LABELS[tier.tier]}</h4>
      <ul className="check-parts">
        {tier.parts.map((part) => (
          <PartRow key={part.part} part={part} />
        ))}
      </ul>
    </div>
  );
}

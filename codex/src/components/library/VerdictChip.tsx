import Icon from "@/components/common/Icon";
import { OVERALL_VERDICTS } from "@/constants/run-check-copy";
import type { VerdictChipProps } from "@/types/library/run-check";

/** Icon and words together, so the verdict never rests on colour alone. */
export default function VerdictChip({ overall }: VerdictChipProps) {
  const { label, icon } = OVERALL_VERDICTS[overall];
  return (
    <span className="verdict-chip" data-verdict={overall}>
      <Icon name={icon} />
      {label}
    </span>
  );
}

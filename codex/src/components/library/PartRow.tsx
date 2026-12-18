import Icon from "@/components/common/Icon";
import { HAVE_LABEL, NEED_LABEL, PART_STATUS } from "@/constants/run-check-copy";
import type { PartRowProps } from "@/types/library/run-check";

export default function PartRow({ part }: PartRowProps) {
  const { label, icon } = PART_STATUS[part.status];
  return (
    <li className="check-part" data-status={part.status}>
      <span className="check-part-status">
        <Icon name={icon} />
        {label}
      </span>
      <span className="check-part-name">{part.part}</span>
      <span className="check-part-detail selectable">
        {NEED_LABEL}: {part.need}. {HAVE_LABEL}: {part.have}.
      </span>
    </li>
  );
}

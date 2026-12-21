import type { ViewHeaderProps } from "@/types/library/components";

export default function ViewHeader({ title, count, total }: ViewHeaderProps) {
  return (
    <h2 className="view-title">
      {title} <span className="view-count">{count === total ? count : `${count} of ${total}`}</span>
    </h2>
  );
}

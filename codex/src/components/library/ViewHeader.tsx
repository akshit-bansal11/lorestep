import type { ViewHeaderProps } from "@/types/library/components";

export default function ViewHeader({ title, count, total }: ViewHeaderProps) {
  return (
    <p className="view-header">
      {count === total ? `${title} · ${count}` : `${title} · ${count} of ${total}`}
    </p>
  );
}

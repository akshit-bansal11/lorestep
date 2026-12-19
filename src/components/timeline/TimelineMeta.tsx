import { NUM_CLASS } from "@/constants/canon/ui";
import type { TimelineBit } from "@/types/canon/timeline";
import { cn } from "@/utils/cn";

interface TimelineMetaProps {
  bits: readonly TimelineBit[];
}

export default function TimelineMeta({ bits }: TimelineMetaProps) {
  if (bits.length === 0) return null;

  return (
    <span className={cn(NUM_CLASS, "flex flex-wrap items-center gap-x-2 text-[14px] text-faint")}>
      {bits.map(([field, bit], index) => (
        <span className="flex items-center gap-2" key={field}>
          {index > 0 ? <span aria-hidden="true">·</span> : null}
          <span>{bit}</span>
        </span>
      ))}
    </span>
  );
}

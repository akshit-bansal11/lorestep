import type { ReactNode } from "react";
import { SECTION_TITLE_CLASS } from "@/constants/canon/ui";

interface TimelineGroupHeaderProps {
  title: string | null;
  blurb: string;
  marker?: ReactNode;
}

/** The group's title and blurb; `marker` goes before the title (the dropdown arrow). */
export default function TimelineGroupHeader({ title, blurb, marker }: TimelineGroupHeaderProps) {
  const heading = title === null ? null : <h2 className={SECTION_TITLE_CLASS}>{title}</h2>;

  return (
    <>
      {marker === undefined ? (
        heading
      ) : (
        <span className="flex items-center gap-2">
          {marker}
          {heading}
        </span>
      )}
      {blurb === "" ? null : (
        <p className="max-w-prose text-[16px] text-muted leading-relaxed">{blurb}</p>
      )}
    </>
  );
}

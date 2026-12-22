import type { ReactNode } from "react";
import LogRowButton from "@/components/log/LogRowButton";
import TimelineMeta from "@/components/timeline/TimelineMeta";
import TitleCardButton from "@/components/titles/TitleCardButton";
import TitlePoster from "@/components/titles/TitlePoster";
import { NUM_CLASS, TITLE_CLASS } from "@/constants/canon/ui";
import type { TimelineRow as TimelineRowData } from "@/types/canon/timeline";
import type { TitleRowCard } from "@/types/titles/title";
import { cn } from "@/utils/cn";

interface TimelineRowProps {
  row: TimelineRowData;
  position: number;
  detail?: ReactNode;
  /** The title card and poster for this row; absent leaves the row as plain text. */
  card?: TitleRowCard;
}

export default function TimelineRow({ row, position, detail, card }: TimelineRowProps) {
  // A marker is not a thing to watch — it explains where a run of episodes sits
  // against the films around it. Rendering it as another numbered title would
  // claim it is watchable and throw the count off.
  if (row.kind === "marker") {
    return (
      <li className="flex gap-3 py-1.5 pl-11" id={row.id}>
        <span className="text-[16px] text-faint italic leading-relaxed">↳ {row.title}</span>
      </li>
    );
  }

  const hasDetail = detail !== undefined && detail !== null;
  const name = `${row.title}${row.nameSuffix ?? ""}`;
  // A merged row is named for the whole run, so its title card is too.
  const shown = card && {
    ...card,
    info: { ...card.info, title: row.title, note: row.noteOnly ? "" : row.note },
  };

  return (
    <li
      className={cn(
        "group relative flex scroll-mt-24 gap-3 rounded-card py-2 transition-colors duration-[160ms] target:bg-surface has-[:target]:bg-surface hover:bg-surface motion-reduce:transition-none",
        row.log === null ? "pr-2" : "pr-12",
      )}
      id={row.id}
    >
      {row.anchors?.map((anchor) => (
        <span className="absolute top-0 scroll-mt-24" id={anchor} key={anchor} />
      ))}
      <span
        className={cn(
          TITLE_CLASS,
          NUM_CLASS,
          "relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border border-line bg-canvas text-[14px] text-faint",
          "transition-colors duration-[160ms] group-hover:border-accent group-hover:text-accent motion-reduce:transition-none",
        )}
      >
        {position}
      </span>
      {card === undefined ? null : (
        <TitlePoster alt={`Poster for ${name}`} className="w-9" slot="row" src={card.poster} />
      )}
      {/* Title and details on the left, the note beside them from lg up, so a
          wide screen spreads each row across instead of leaving it empty. */}
      <span
        className={cn(
          "grid flex-1 grid-cols-1 gap-1 pt-1 lg:gap-x-10",
          hasDetail
            ? "lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)_auto] 2xl:grid-cols-[minmax(0,30rem)_minmax(0,1fr)_auto]"
            : "lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] 2xl:grid-cols-[minmax(0,30rem)_minmax(0,1fr)]",
        )}
      >
        <span className="flex flex-col gap-1">
          {shown === undefined ? (
            <span className="text-[16px] text-ink leading-tight">
              {row.title}
              <span className="sr-only">{row.nameSuffix}</span>
            </span>
          ) : (
            <TitleCardButton card={shown} nameSuffix={row.nameSuffix} />
          )}
          <TimelineMeta bits={row.bits} />
        </span>
        {row.note === "" ? null : (
          <span className="max-w-prose text-[16px] text-muted leading-relaxed">
            {row.note}
          </span>
        )}
        {hasDetail ? (
          <span className="flex flex-col items-start gap-2 lg:col-start-3 lg:items-end">
            {detail}
          </span>
        ) : null}
      </span>
      {row.log !== null ? (
        <LogRowButton className="absolute top-2 right-2" name={name} target={row.log} />
      ) : null}
    </li>
  );
}

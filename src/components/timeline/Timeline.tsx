import type { ReactNode } from "react";
import ToastRegion from "@/components/log/ToastRegion";
import TimelineGroupHeader from "@/components/timeline/TimelineGroupHeader";
import TimelineRow from "@/components/timeline/TimelineRow";
import type { TimelineBlock, TimelineRow as TimelineRowData } from "@/types/canon/timeline";
import type { TitleRowCard } from "@/types/titles/title";

interface TimelineProps {
  blocks: readonly TimelineBlock[];
  renderDetail?: (row: TimelineRowData) => ReactNode;
  /** Title cards and posters by row id. Without them a row is plain text, as before. */
  cards?: Readonly<Record<string, TitleRowCard>>;
}

export default function Timeline({ blocks, renderDetail, cards }: TimelineProps) {
  // Stop numbers, computed before render: a dropdown or standalone storyline is not part of the
  // previous run, so its stops count from one; placement markers take no number.
  const positions = new Map<string, number>();
  let position = 0;
  for (const block of blocks) {
    if (block.restart) position = 0;
    for (const row of block.rows) {
      if (row.kind === "title") position += 1;
      positions.set(`${block.id}/${row.id}`, position);
    }
  }

  const counts = new Map<string, number>();
  for (const { title } of blocks.flatMap((block) => block.rows)) {
    counts.set(title, (counts.get(title) ?? 0) + 1);
  }
  const named = (row: TimelineRowData): TimelineRowData =>
    (counts.get(row.title) ?? 0) > 1 && row.log?.year != null
      ? { ...row, nameSuffix: ` (${row.log.year})` }
      : row;

  return (
    <div className="flex flex-col gap-7">
      <ToastRegion />
      {blocks.map((block) => {
        const list = (
          // The rail runs through the centre of the numbered stops.
          <ol className="relative m-0 flex list-none flex-col p-0 before:absolute before:top-3 before:bottom-3 before:left-[13.5px] before:w-px before:bg-line">
            {block.rows.map((row) => {
              return (
                <TimelineRow
                  card={cards?.[row.sourceId ?? row.id]}
                  detail={row.kind === "title" ? renderDetail?.(row) : undefined}
                  key={row.id}
                  position={positions.get(`${block.id}/${row.id}`) ?? 0}
                  row={named(row)}
                />
              );
            })}
          </ol>
        );

        if (block.collapsed) {
          return (
            <details
              className="group/side flex flex-col gap-2 rounded-card border border-line p-4"
              key={block.id}
            >
              <summary className="flex cursor-pointer list-none flex-col gap-1 [&::-webkit-details-marker]:hidden">
                <TimelineGroupHeader
                  blurb={block.blurb}
                  marker={
                    <span
                      aria-hidden="true"
                      className="text-faint transition-transform duration-[160ms] group-open/side:rotate-90 motion-reduce:transition-none"
                    >
                      ▸
                    </span>
                  }
                  title={block.title}
                />
              </summary>
              {list}
            </details>
          );
        }

        return (
          <section className="flex flex-col gap-2" key={block.id}>
            {block.title === null && block.blurb === "" ? null : (
              <header className="flex flex-col gap-1">
                <TimelineGroupHeader blurb={block.blurb} title={block.title} />
              </header>
            )}
            {list}
          </section>
        );
      })}
    </div>
  );
}

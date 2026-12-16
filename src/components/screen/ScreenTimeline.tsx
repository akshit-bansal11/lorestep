import type { ReactNode } from "react";
import { NUM_CLASS, SECTION_TITLE_CLASS, TITLE_CLASS } from "@/constants/canon/ui";
import type { ScreenEntry, ScreenFranchise, ScreenGroup } from "@/types/canon/screen";
import { cn } from "@/utils/cn";

const TYPE_LABEL: Record<string, string> = {
  tv: "series",
  movie: "film",
  animated: "animated",
  special: "special",
  ova: "ova",
};

function Meta({ entry }: { entry: ScreenEntry }) {
  // Keyed by field, not by text: a film set in the year it came out would
  // otherwise render two identical bits under one key. That case shows once.
  const bits: [string, string][] = [];
  if (entry.type !== null) bits.push(["type", TYPE_LABEL[entry.type] ?? entry.type]);
  if (entry.year !== null) bits.push(["year", String(entry.year)]);
  if (entry.chronologicalYear !== null && entry.chronologicalYear !== String(entry.year)) {
    bits.push(["chronologicalYear", entry.chronologicalYear]);
  }
  if (entry.seasons !== null) bits.push(["seasons", `${entry.seasons} seasons`]);
  if (entry.episodes !== null) bits.push(["episodes", `${entry.episodes} ep`]);
  if (entry.tag !== null) bits.push(["tag", entry.tag]);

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

function Row({ entry, position }: { entry: ScreenEntry; position: number }) {
  // A marker is not a thing to watch — it explains where a run of episodes sits
  // against the films around it. Rendering it as another numbered title would
  // claim it is watchable and throw the count off.
  if (entry.kind === "marker") {
    return (
      <li className="flex gap-3 py-1.5 pl-11">
        <span className="text-[16px] text-faint italic leading-relaxed">↳ {entry.name}</span>
      </li>
    );
  }

  return (
    <li className="group flex gap-3 rounded-card py-2 pr-2 transition-colors duration-[160ms] hover:bg-surface motion-reduce:transition-none">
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
      {/* Title and details on the left, the note beside them from lg up, so a
          wide screen spreads each row across instead of leaving it empty. */}
      <span className="grid flex-1 grid-cols-1 gap-1 pt-1 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:gap-x-10 2xl:grid-cols-[minmax(0,30rem)_minmax(0,1fr)]">
        <span className="flex flex-col gap-1">
          <span className="text-[16px] text-ink leading-tight">{entry.name}</span>
          <Meta entry={entry} />
        </span>
        {entry.note === "" ? null : (
          <span className="max-w-prose text-[16px] text-muted leading-relaxed">{entry.note}</span>
        )}
      </span>
    </li>
  );
}

/** The group's title and blurb; `marker` goes before the title (the dropdown arrow). */
function GroupHeader({ group, marker }: { group: ScreenGroup; marker?: ReactNode }) {
  const title = <h2 className={SECTION_TITLE_CLASS}>{group.name}</h2>;
  return (
    <>
      {marker === undefined ? (
        title
      ) : (
        <span className="flex items-center gap-2">
          {marker}
          {title}
        </span>
      )}
      {group.blurb === "" ? null : (
        <p className="max-w-prose text-[16px] text-muted leading-relaxed">{group.blurb}</p>
      )}
    </>
  );
}

interface ScreenTimelineProps {
  franchise: ScreenFranchise;
}

export default function ScreenTimeline({ franchise }: ScreenTimelineProps) {
  const ordered = [...franchise.entries].sort((left, right) => left.order - right.order);

  // Ungrouped chronologies (the MCU watch order is one flat run) get a single
  // nameless block rather than a special-cased branch further down.
  const blocks: { group: ScreenGroup | null; entries: ScreenEntry[] }[] = [];
  for (const entry of ordered) {
    const group = franchise.groups.find((item) => item.id === entry.group) ?? null;
    const last = blocks.at(-1);
    if (last !== undefined && last.group?.id === group?.id) last.entries.push(entry);
    else blocks.push({ group, entries: [entry] });
  }

  let position = 0;

  return (
    <div className="flex flex-col gap-7">
      {blocks.map((block) => {
        // A dropdown is not part of the main run, so its stops count from one.
        const side = block.group?.side === true;
        if (side) position = 0;

        const list = (
          // The rail runs through the centre of the numbered stops.
          <ol className="relative m-0 flex list-none flex-col p-0 before:absolute before:top-3 before:bottom-3 before:left-[13.5px] before:w-px before:bg-line">
            {block.entries.map((entry) => {
              if (entry.kind === "title") position += 1;
              return <Row entry={entry} key={entry.id} position={position} />;
            })}
          </ol>
        );

        if (block.group !== null && side) {
          return (
            <details
              className="group/side flex flex-col gap-2 rounded-card border border-line p-4"
              key={block.group.id}
            >
              <summary className="flex cursor-pointer list-none flex-col gap-1 [&::-webkit-details-marker]:hidden">
                <GroupHeader
                  group={block.group}
                  marker={
                    <span
                      aria-hidden="true"
                      className="text-faint transition-transform duration-[160ms] group-open/side:rotate-90 motion-reduce:transition-none"
                    >
                      ▸
                    </span>
                  }
                />
              </summary>
              {list}
            </details>
          );
        }

        return (
          <section className="flex flex-col gap-2" key={block.group?.id ?? "ungrouped"}>
            {block.group === null ? null : (
              <header className="flex flex-col gap-1">
                <GroupHeader group={block.group} />
              </header>
            )}
            {list}
          </section>
        );
      })}
    </div>
  );
}

"use client";

import { useId } from "react";

import PeopleGrid from "@/components/log/modal/PeopleGrid";
import { TITLE_CLASS } from "@/constants/canon/ui";
import { LOG_SECONDARY_CLASS } from "@/constants/log/classes";
import { LIBRARY_COPY } from "@/constants/log/copy";
import type { EntryMetadataState } from "@/hooks/log/use-entry-metadata";
import type { EntryMetadata } from "@/types/log/entry-metadata";
import { cn } from "@/utils/cn";

interface MetadataPanelProps {
  state: EntryMetadataState;
}

const SKELETON_CHIPS = ["a", "b", "c"] as const;
const SKELETON_PEOPLE = ["a", "b", "c", "d", "e", "f"] as const;
const CHIP_CLASS = "rounded-full bg-raise px-2.5 py-1 text-[12px] text-ink";
const SECTION_LABEL_CLASS = "font-medium text-[12px] text-muted";
const copy = LIBRARY_COPY.modal;

/** Overview, genres, themes and cast/team section for the entry modal with all five states. */
export default function MetadataPanel({ state }: MetadataPanelProps) {
  const headingId = useId();

  if (state.status === "idle") return null;

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4 border-line border-t pt-4">
      <h3 className={cn(TITLE_CLASS, "text-[18px] text-ink")} id={headingId}>
        {copy.details}
      </h3>

      {state.status === "loading" && (
        <div aria-live="polite" className="flex flex-col gap-4" role="status">
          <p className="sr-only">{copy.loadingDetails}</p>
          <div aria-hidden="true" className="flex flex-col gap-2">
            <div className="h-4 w-full animate-pulse rounded bg-raise motion-reduce:animate-none" />
            <div className="h-4 w-11/12 animate-pulse rounded bg-raise motion-reduce:animate-none" />
            <div className="h-4 w-3/4 animate-pulse rounded bg-raise motion-reduce:animate-none" />
          </div>
          <div aria-hidden="true" className="flex flex-wrap gap-1.5">
            {SKELETON_CHIPS.map((id) => (
              <div
                className="h-6 w-16 animate-pulse rounded-full bg-raise motion-reduce:animate-none"
                key={id}
              />
            ))}
          </div>
          <div aria-hidden="true" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {SKELETON_PEOPLE.map((id) => (
              <div className="flex items-center gap-2.5" key={id}>
                <div className="size-12 shrink-0 animate-pulse rounded-full bg-raise motion-reduce:animate-none" />
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="h-3.5 w-3/4 animate-pulse rounded bg-raise motion-reduce:animate-none" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-raise motion-reduce:animate-none" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {state.status === "error" && (
        <div className="flex flex-col items-start gap-3" role="alert">
          <p className="text-[13px] text-danger">{state.message}</p>
          <button className={LOG_SECONDARY_CLASS} onClick={state.retry} type="button">
            {copy.tryAgain}
          </button>
        </div>
      )}

      {state.status === "empty" && <p className="text-[13px] text-muted">{copy.noDetails}</p>}

      {state.status === "ready" && state.data !== null && <MetadataReady data={state.data} />}
    </section>
  );
}

interface MetadataReadyProps {
  data: EntryMetadata;
}

function MetadataReady({ data }: MetadataReadyProps) {
  const overview = data.description?.trim() ?? "";
  const genres = data.genres ?? [];
  const themes = data.themes ?? [];
  const people = data.people ?? [];

  return (
    <div className="flex flex-col gap-4">
      {overview !== "" && (
        <p className="max-w-prose text-[14px] text-ink leading-relaxed">{overview}</p>
      )}

      {genres.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <h4 className={SECTION_LABEL_CLASS}>{copy.genres}</h4>
          <ul className="flex flex-wrap gap-1.5">
            {genres.map((genre) => (
              <li className={CHIP_CLASS} key={genre}>
                {genre}
              </li>
            ))}
          </ul>
        </div>
      )}

      {themes.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <h4 className={SECTION_LABEL_CLASS}>{copy.themes}</h4>
          <ul className="flex flex-wrap gap-1.5">
            {themes.map((theme) => (
              <li className={CHIP_CLASS} key={theme}>
                {theme}
              </li>
            ))}
          </ul>
        </div>
      )}

      {people.length > 0 && (
        <div className="flex flex-col gap-2">
          <h4 className={SECTION_LABEL_CLASS}>{copy.castAndTeam}</h4>
          <PeopleGrid people={people} />
        </div>
      )}
    </div>
  );
}

"use client";

import Image from "next/image";
import TitlePoster from "@/components/titles/TitlePoster";
import { NUM_CLASS } from "@/constants/canon/ui";
import { useTitleDetails } from "@/hooks/titles/use-title-details";
import type { TitleCardInfo } from "@/types/titles/title";
import { refQuery } from "@/utils/titles/ref-query";

interface TitleCardBodyProps {
  info: TitleCardInfo;
  /** The poster the page already resolved, shown at once while details load. */
  poster: string | null;
}

export default function TitleCardBody({ info, poster }: TitleCardBodyProps) {
  const state = useTitleDetails(info.ref === null ? null : refQuery(info.ref));
  const details = state.status === "ready" ? state.details : null;

  const facts = [
    info.year === null ? null : `Released ${info.year}`,
    info.storyYear === null ? null : `Story year ${info.storyYear}`,
  ].filter((fact): fact is string => fact !== null);
  const synopsis = details?.synopsis || info.note;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-4">
        <TitlePoster
          alt={`Poster for ${info.title}`}
          className="w-28"
          sizes="112px"
          src={details?.poster ?? poster}
        />
        <div className="flex min-w-0 flex-col gap-2">
          {facts.length === 0 ? null : (
            <p className={`${NUM_CLASS} text-[14px] text-faint`}>{facts.join(" · ")}</p>
          )}
          {synopsis === "" ? null : (
            <p className="text-[16px] text-muted leading-relaxed">{synopsis}</p>
          )}
          {details?.storyline ? (
            <p className="text-[16px] text-muted leading-relaxed">{details.storyline}</p>
          ) : null}
        </div>
      </div>

      <p aria-live="polite" className="text-[14px] text-faint" role="status">
        {state.status === "loading" ? "Loading details…" : null}
        {state.status === "error" ? "Details are unavailable right now. Try again later." : null}
        {info.ref === null ? "No synopsis or cast is linked for this title yet." : null}
      </p>

      {details === null || details.cast.length === 0 ? null : (
        <section aria-label="Cast" className="flex flex-col gap-2">
          <h3 className="text-[14px] text-faint">
            {info.ref?.source === "igdb" ? "Studios" : "Cast"}
          </h3>
          <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-4">
            {details.cast.map((person) => (
              <li className="flex flex-col gap-1" key={`${person.name}/${person.role}`}>
                {person.image === null ? (
                  <span aria-hidden="true" className="aspect-[2/3] rounded-control bg-raise" />
                ) : (
                  <span className="relative block aspect-[2/3] overflow-hidden rounded-control bg-raise">
                    <Image
                      alt={person.name}
                      className="object-cover"
                      fill
                      sizes="120px"
                      src={person.image}
                    />
                  </span>
                )}
                <span className="text-[14px] text-ink leading-tight">{person.name}</span>
                <span className="text-[12px] text-faint leading-tight">{person.role}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

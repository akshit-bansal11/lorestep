"use client";

import { useState } from "react";

import { LOG_CONTROL_CLASS, LOG_LABEL_CLASS, LOG_SECONDARY_CLASS } from "@/constants/log/classes";
import { LOG_FORM_COPY } from "@/constants/log/log-form-copy";
import { useMetadataSearch } from "@/hooks/log/use-metadata-search";
import type { MediaKind, SearchResult } from "@/types/metadata/metadata";
import { cn } from "@/utils/cn";
import { describeResult } from "@/utils/log/describe-result";
import { failureMessage } from "@/utils/log/failure-message";

const copy = LOG_FORM_COPY.pinPicker;

interface PinPickerProps {
  kind: MediaKind | "";
  query: string;
  pinned: SearchResult | null;
  onPin: (result: SearchResult | null) => void;
}

/** Optional metadata search to match a timeline title against an external provider entry. */
export default function PinPicker({ kind, query, pinned, onPin }: PinPickerProps) {
  const [term, setTerm] = useState(query);
  const search = useMetadataSearch(term, kind);
  const results =
    kind === "" ? search.results : search.results.filter((result) => result.type === kind);
  const noResults =
    !search.loading && !search.idle && search.failure === null && results.length === 0;

  return (
    <fieldset className="flex flex-col gap-3 rounded-control border border-line p-3">
      <legend className="px-1 text-[12px] text-muted">{copy.legend}</legend>

      <label className={LOG_LABEL_CLASS}>
        {copy.searchLabel}
        <input
          autoComplete="off"
          className={cn(LOG_CONTROL_CLASS, "w-full")}
          onChange={(event) => setTerm(event.target.value)}
          type="search"
          value={term}
        />
      </label>

      {pinned !== null ? (
        <div className="flex items-center justify-between gap-3 rounded-control border border-line bg-raise px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] text-ink">{pinned.title}</p>
            <p className="text-[11px] text-muted">{describeResult(pinned)}</p>
          </div>
          <button className={LOG_SECONDARY_CLASS} onClick={() => onPin(null)} type="button">
            {copy.unpin}
          </button>
        </div>
      ) : (
        <>
          <div aria-live="polite" role="status">
            {search.loading && <p className="text-[13px] text-muted">{copy.searching}</p>}
          </div>

          <div role="alert">
            {search.failure !== null && (
              <div className="flex flex-col items-start gap-2">
                <p className="text-[13px] text-danger">{failureMessage(search.failure)}</p>
                <button className={LOG_SECONDARY_CLASS} onClick={search.retry} type="button">
                  {copy.retry}
                </button>
              </div>
            )}
          </div>

          {noResults && <p className="text-[13px] text-muted">{copy.empty}</p>}

          {results.length > 0 && (
            <ul
              aria-label={copy.results}
              className="flex max-h-48 flex-col divide-y divide-line overflow-y-auto"
            >
              {results.map((result) => (
                <li key={`${result.type}-${result.id}`}>
                  <button
                    className="flex min-h-11 w-full flex-col items-start justify-center rounded-control px-2 py-2 text-left transition-colors duration-[160ms] hover:bg-raise motion-reduce:transition-none"
                    onClick={() => onPin(result)}
                    type="button"
                  >
                    <span className="text-[13px] text-ink">{result.title}</span>
                    <span className="text-[11px] text-muted">{describeResult(result)}</span>
                    <span className="sr-only">{copy.pick.replace("{title}", result.title)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </fieldset>
  );
}

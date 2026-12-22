"use client";

import { useState } from "react";
import ModalDialog from "@/components/log/ModalDialog";
import TitleCardBody from "@/components/titles/TitleCardBody";
import type { TitleRowCard } from "@/types/titles/title";

interface TitleCardButtonProps {
  card: TitleRowCard;
  /** Part of the accessible name only. */
  nameSuffix?: string;
}

/** A timeline row's title. Opens the title card; the native dialog returns focus here on close. */
export default function TitleCardButton({ card, nameSuffix }: TitleCardButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        aria-haspopup="dialog"
        className="group/title min-h-6 rounded-control text-left text-[16px] text-ink leading-tight hover:text-accent focus-visible:text-accent"
        onClick={() => setOpen(true)}
        type="button"
      >
        <span className="underline decoration-edge underline-offset-4 group-hover/title:decoration-accent">
          {card.info.title}
        </span>
        {nameSuffix === undefined ? null : <span className="sr-only">{nameSuffix}</span>}
        {/* The visible cue that the title opens details; `aria-haspopup` says it to a screen reader. */}
        <svg
          aria-hidden="true"
          className="ml-1.5 inline size-3.5 align-[-2px] text-faint"
          fill="none"
          focusable="false"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path d="M12 16v-5M12 8h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
        </svg>
      </button>
      <ModalDialog
        initialFocus="heading"
        onClose={() => setOpen(false)}
        open={open}
        title={card.info.title}
        variant="centre"
      >
        <TitleCardBody info={card.info} poster={card.poster} />
      </ModalDialog>
    </>
  );
}

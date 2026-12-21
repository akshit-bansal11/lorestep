"use client";

import { useState } from "react";
import ModalDialog from "@/components/log/ModalDialog";
import TitleCardBody from "@/components/titles/TitleCardBody";
import type { TitleRowCard } from "@/types/titles/title";

interface TitleCardButtonProps {
  card: TitleRowCard;
}

/** A timeline row's title. Opens the title card; the native dialog returns focus here on close. */
export default function TitleCardButton({ card }: TitleCardButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        aria-haspopup="dialog"
        className="rounded-control text-left text-[16px] text-ink leading-tight hover:text-accent focus-visible:text-accent"
        onClick={() => setOpen(true)}
        type="button"
      >
        {card.info.title}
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

"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import CommandPalette from "@/components/canon/CommandPalette";
import ModalDialog from "@/components/log/ModalDialog";
import { CONTROL_CLASS, NUM_CLASS } from "@/constants/canon/ui";
import { useHotkeys } from "@/hooks/canon/use-hotkeys";
import { usePaletteIndex } from "@/hooks/canon/use-palette-index";
import type { SearchHit } from "@/types/canon/search";
import { cn } from "@/utils/cn";

interface GamesPaletteProps {
  className?: string;
}

export default function GamesPalette({ className }: GamesPaletteProps) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  const { index, load } = usePaletteIndex();

  const openPalette = () => {
    setOpen(true);
    load();
  };

  useHotkeys({
    "mod+k": openPalette,
  });

  const onPick = useCallback(
    (hit: SearchHit) => {
      setOpen(false);
      const href =
        hit.kind === "franchise"
          ? `/games/${hit.franchiseId}`
          : `/games/${hit.franchiseId}#${hit.id}`;
      router.push(href);
    },
    [router],
  );

  return (
    <>
      <button
        className={cn(
          CONTROL_CLASS,
          "inline-flex items-center gap-2 self-start text-[13px]",
          className,
        )}
        onClick={openPalette}
        type="button"
      >
        Search games{" "}
        <span className={cn(NUM_CLASS, "text-[13px] text-faint pointer-coarse:hidden")}>
          (Ctrl K)
        </span>
      </button>

      <ModalDialog
        initialFocus="field"
        onClose={() => setOpen(false)}
        open={open}
        title="Jump to a franchise or game"
        variant="centre"
      >
        {index.status === "ready" ? (
          <CommandPalette franchises={index.franchises} onPick={onPick} />
        ) : null}
        {index.status === "loading" ? (
          <p className="text-[13px] text-faint" role="status">
            Loading the search index…
          </p>
        ) : null}
        {index.status === "error" ? (
          <div className="flex flex-col items-start gap-3" role="alert">
            <p className="text-[13px] text-danger">The search index did not load.</p>
            <button className={CONTROL_CLASS} onClick={load} type="button">
              Try again
            </button>
          </div>
        ) : null}
      </ModalDialog>
    </>
  );
}

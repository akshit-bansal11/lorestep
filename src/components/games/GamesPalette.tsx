"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import CommandPalette from "@/components/canon/CommandPalette";
import ModalDialog from "@/components/log/ModalDialog";
import { CONTROL_CLASS, NUM_CLASS } from "@/constants/canon/ui";
import { useHotkeys } from "@/hooks/canon/use-hotkeys";
import type { PaletteFranchise, SearchHit } from "@/types/canon/search";
import { cn } from "@/utils/cn";

interface GamesPaletteProps {
  franchises: readonly PaletteFranchise[];
  className?: string;
}

export default function GamesPalette({ franchises, className }: GamesPaletteProps) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  useHotkeys({
    "mod+k": () => setOpen(true),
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

        onClick={() => setOpen(true)}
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
        <CommandPalette franchises={franchises} onPick={onPick} />
      </ModalDialog>
    </>
  );
}

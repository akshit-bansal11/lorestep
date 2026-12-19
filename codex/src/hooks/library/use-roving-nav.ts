import { type KeyboardEvent, useEffect, useState } from "react";
import { nextIndex } from "@/lib/library/grid-nav";
import { tileId } from "@/lib/library/tile-id";
import type { RovingNavArgs } from "@/types/library/hooks";

export function useRovingNav(args: RovingNavArgs): {
  onKeyDown: (event: KeyboardEvent<HTMLElement>, index: number) => void;
} {
  const { count, columns, pageRows, ignoreKeys, idAt, reveal, onSelect, onPlay } = args;
  const [focusTarget, setFocusTarget] = useState<{ id: number } | null>(null);

  useEffect(() => {
    if (!focusTarget) return;
    document.getElementById(tileId(focusTarget.id))?.focus({ preventScroll: true });
  }, [focusTarget]);

  function onKeyDown(event: KeyboardEvent<HTMLElement>, index: number) {
    const currentId = idAt(index);
    if (currentId === null) return;
    if (event.key === "Enter") {
      event.preventDefault();
      onPlay(currentId);
      return;
    }
    if (ignoreKeys?.includes(event.key)) return;
    const target = nextIndex(event.key, index, columns, pageRows, count);
    const nextId = target === null ? null : idAt(target);
    if (target === null || nextId === null) return;
    event.preventDefault();
    onSelect(nextId);
    reveal(target);
    setFocusTarget({ id: nextId });
  }

  return { onKeyDown };
}

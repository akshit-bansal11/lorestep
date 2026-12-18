import { useEffect, useRef } from "react";
import { popupMenu } from "@/lib/ipc/menu";
import type { MenuSpec } from "@/types/shell/menu";

const RIGHT_BUTTON = 2;

/**
 * Opens a native menu for whatever `menuFor` returns. A right-click opens it at the pointer;
 * Shift+F10 and the Menu key fire contextmenu on the focused item, so it opens below that item.
 */
export function useContextMenu(menuFor: (target: Element) => MenuSpec[] | null): void {
  const menuForRef = useRef(menuFor);
  menuForRef.current = menuFor;

  useEffect(() => {
    function onContextMenu(event: MouseEvent) {
      if (!(event.target instanceof Element)) return;
      const items = menuForRef.current(event.target);
      if (!items) return;
      const box = event.target.getBoundingClientRect();
      const pointer = event.button === RIGHT_BUTTON;
      const x = pointer ? event.clientX : box.left;
      const y = pointer ? event.clientY : box.bottom;
      popupMenu(items, x, y).catch((error: unknown) => console.error("menu failed", error));
    }
    document.addEventListener("contextmenu", onContextMenu);
    return () => document.removeEventListener("contextmenu", onContextMenu);
  }, []);
}

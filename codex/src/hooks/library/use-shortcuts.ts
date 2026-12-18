import { useEffect, useRef } from "react";
import { TEXT_FIELD_SELECTOR } from "@/constants/shell";
import { type ShortcutAction, shortcutAction } from "@/lib/library/shortcuts";

export function useShortcuts(handlers: Partial<Record<ShortcutAction, () => void>>): void {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      // F2 and Delete without Ctrl edit text while a field has focus.
      const typing = event.target instanceof Element && event.target.closest(TEXT_FIELD_SELECTOR);
      if (typing && !event.ctrlKey) return;
      const action = shortcutAction(event);
      const handler = action === null ? undefined : handlersRef.current[action];
      if (!handler) return;
      event.preventDefault();
      handler();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}

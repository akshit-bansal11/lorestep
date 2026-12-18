import { useEffect, useRef } from "react";
import { type ShortcutAction, shortcutAction } from "@/lib/library/shortcuts";

export function useShortcuts(handlers: Partial<Record<ShortcutAction, () => void>>): void {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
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

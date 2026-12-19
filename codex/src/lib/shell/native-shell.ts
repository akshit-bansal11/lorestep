import {
  BLOCKED_CTRL_KEYS,
  BLOCKED_CTRL_SHIFT_KEYS,
  BLOCKED_KEYS,
  HISTORY_MOUSE_BUTTONS,
  TEXT_FIELD_SELECTOR,
} from "@/constants/shell";

function isBrowserKey(event: KeyboardEvent): boolean {
  if (event.altKey) return event.key === "ArrowLeft" || event.key === "ArrowRight";
  if (BLOCKED_KEYS.has(event.key)) return true;
  if (!event.ctrlKey) return false;
  const key = event.key.toLowerCase();
  return event.shiftKey ? BLOCKED_CTRL_SHIFT_KEYS.has(key) : BLOCKED_CTRL_KEYS.has(key);
}

function inTextField(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(TEXT_FIELD_SELECTOR) !== null;
}

/**
 * Turns off what makes the WebView act like a browser: reload, find, print, devtools,
 * history navigation, the default context menu and dragging images or links out.
 * preventDefault only, so app shortcuts (Ctrl+F focuses search) still see the event.
 */
export function installNativeShell(): void {
  window.addEventListener(
    "keydown",
    (event) => {
      if (isBrowserKey(event)) event.preventDefault();
    },
    { capture: true },
  );
  const blockHistoryButton = (event: MouseEvent) => {
    if (HISTORY_MOUSE_BUTTONS.has(event.button)) event.preventDefault();
  };
  window.addEventListener("mousedown", blockHistoryButton, { capture: true });
  window.addEventListener("mouseup", blockHistoryButton, { capture: true });
  // The WebView menu ("Save image as", "Inspect") is browser chrome; app menus are native.
  document.addEventListener("contextmenu", (event) => event.preventDefault());
  document.addEventListener("dragstart", (event) => {
    if (!inTextField(event.target)) event.preventDefault();
  });
}

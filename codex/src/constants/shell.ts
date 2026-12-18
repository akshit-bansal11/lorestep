/** Elements that keep browser text behaviour: caret, selection, drag of selected text. */
export const TEXT_FIELD_SELECTOR = "input, textarea, select, [contenteditable]";

/** The nav rail folder tree; F2 and Delete act on its selected folder while it has focus. */
export const FOLDER_TREE_SELECTOR = '[role="tree"]';

/** Keys the WebView treats as browser commands (find, reload, devtools, caret browsing). */
export const BLOCKED_KEYS: ReadonlySet<string> = new Set([
  "F3",
  "F5",
  "F7",
  "F12",
  "BrowserBack",
  "BrowserForward",
  "BrowserRefresh",
]);

/** Ctrl+<key>: reload, print, find, find next, view source, save, downloads, history. */
export const BLOCKED_CTRL_KEYS: ReadonlySet<string> = new Set([
  "r",
  "p",
  "f",
  "g",
  "u",
  "s",
  "j",
  "h",
]);

/** Ctrl+Shift+<key>: hard reload and the devtools panels. */
export const BLOCKED_CTRL_SHIFT_KEYS: ReadonlySet<string> = new Set(["r", "i", "j", "c"]);

/** MouseEvent.button values of the back and forward side buttons. */
export const HISTORY_MOUSE_BUTTONS: ReadonlySet<number> = new Set([3, 4]);

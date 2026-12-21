let locks = 0;

/** Locks page scroll while a modal is open. Counted, so stacked dialogs unlock only when the last closes. Returns an idempotent release. */
export function lockScroll(): () => void {
  locks += 1;
  document.documentElement.style.overflow = "hidden";
  let released = false;
  return () => {
    if (released) return;
    released = true;
    locks -= 1;
    if (locks === 0) document.documentElement.style.removeProperty("overflow");
  };
}

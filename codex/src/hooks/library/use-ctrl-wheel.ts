import { type RefObject, useEffect, useRef } from "react";

// ponytail: one level per event; a pinch fires many, add a delta threshold if jumps are reported.
export function useCtrlWheel(
  ref: RefObject<HTMLElement | null>,
  onStep: (direction: 1 | -1) => void,
): void {
  const stepRef = useRef(onStep);
  stepRef.current = onStep;

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    function onWheel(event: WheelEvent) {
      if (!event.ctrlKey) return;
      event.preventDefault();
      stepRef.current(event.deltaY < 0 ? 1 : -1);
    }
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [ref]);
}

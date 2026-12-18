import { type RefObject, useEffect, useState } from "react";
import type { GridSize } from "@/types/library/hooks";

export function useGridSize(ref: RefObject<HTMLElement | null>): GridSize {
  const [size, setSize] = useState<GridSize>({ width: 0, height: 0, scrollTop: 0 });

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let cancelled = false;
    const measure = () => {
      if (cancelled) return;
      setSize({
        width: element.clientWidth,
        height: element.clientHeight,
        scrollTop: element.scrollTop,
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    element.addEventListener("scroll", measure, { passive: true });
    return () => {
      cancelled = true;
      observer.disconnect();
      element.removeEventListener("scroll", measure);
    };
  }, [ref]);

  return size;
}

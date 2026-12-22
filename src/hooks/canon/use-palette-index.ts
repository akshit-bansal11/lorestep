"use client";

import { useCallback, useRef, useState } from "react";
import { apiRequest } from "@/lib/api/api-request";
import { paletteResponseSchema } from "@/schemas/canon/palette";
import type { PaletteFranchise } from "@/types/canon/search";

export type PaletteIndexState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; franchises: readonly PaletteFranchise[] };

/** The search index, fetched on the first `load` and kept; a failed `load` can be tried again. */
export function usePaletteIndex(): { index: PaletteIndexState; load: () => void } {
  const [index, setIndex] = useState<PaletteIndexState>({ status: "loading" });
  const requested = useRef(false);

  const load = useCallback(() => {
    if (requested.current) return;
    requested.current = true;
    setIndex({ status: "loading" });
    apiRequest("/api/palette", paletteResponseSchema).then((result) => {
      if (result.ok) {
        setIndex({ status: "ready", franchises: result.data.data });
        return;
      }
      requested.current = false;
      setIndex({ status: "error" });
    });
  }, []);

  return { index, load };
}

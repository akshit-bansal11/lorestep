"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

import { entryIdSchema } from "@/schemas/log/entry";
import type { MediaKind } from "@/types/metadata/metadata";
import { isMediaKind } from "@/utils/log/media-kind";

interface OpenParam {
  kind: MediaKind | null;
  openId: string | null;
  clear: () => void;
}

/** Reads and validates `/library?kind=<kind>&open=<entryId>` and clears it with `router.replace`. */
export function useOpenParam(): OpenParam {
  const params = useSearchParams();
  const router = useRouter();

  const rawKind = params.get("kind");
  const kind = rawKind !== null && isMediaKind(rawKind) ? rawKind : null;

  const rawOpen = params.get("open");
  const parsedOpen = rawOpen !== null ? entryIdSchema.safeParse(rawOpen) : null;
  const openId = parsedOpen?.success === true ? parsedOpen.data : null;

  const clear = useCallback(() => {
    router.replace("/library");
  }, [router]);

  return { kind, openId, clear };
}

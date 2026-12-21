import { z } from "zod";

import { apiRequest } from "@/lib/api/api-request";
import { entryResponseSchema } from "@/schemas/log/entry-response";
import { metadataResponseSchema } from "@/schemas/log/metadata-response";
import type { ApiResult } from "@/types/api/api";
import type { Entry } from "@/types/log/entry";
import type { EntryMetadata } from "@/types/log/entry-metadata";
import { isMediaKind } from "@/utils/log/media-kind";

const entryEnvelope = z.object({ data: entryResponseSchema });

/** One entry from `/api/v1/entries/:id`, used by the `?open=` deep link. */
export async function fetchEntry(id: string): Promise<ApiResult<Entry>> {
  const result = await apiRequest(`/api/v1/entries/${encodeURIComponent(id)}`, entryEnvelope);
  return result.ok ? { ok: true, data: result.data.data } : result;
}

/** Enriched metadata for one entry, or null without a request when its kind is not supported. */
export async function fetchEntryMetadata(entry: Entry): Promise<ApiResult<EntryMetadata | null>> {
  if (!isMediaKind(entry.kind)) return { ok: true, data: null };
  const params = new URLSearchParams({ type: entry.kind, title: entry.title });
  if (entry.ext !== null) params.set("id", entry.ext.id);
  if (entry.year !== null) {
    const year = String(entry.year);
    if (/^\d{4}$/.test(year)) params.set("year", year);
  }
  const url = `/api/v1/metadata?${params.toString()}`;
  const result = await apiRequest(url, metadataResponseSchema);
  return result.ok ? { ok: true, data: result.data.data } : result;
}

import { z } from "zod";

import { apiRequest } from "@/lib/api/api-request";
import { type DuplicateRequest, duplicateResponseSchema } from "@/schemas/log/duplicate";
import type { ApiResult } from "@/types/api/api";
import type { DuplicateMatch } from "@/types/log/duplicate";

const duplicatesEnvelope = z.object({ data: duplicateResponseSchema });

/** Check whether a candidate title, external id, or game id matches an existing library entry. */
export async function checkDuplicates(
  input: DuplicateRequest,
): Promise<ApiResult<DuplicateMatch[]>> {
  const result = await apiRequest("/api/v1/entries/duplicates", duplicatesEnvelope, {
    method: "POST",
    json: input,
  });
  return result.ok ? { ok: true, data: result.data.data.matches } : result;
}

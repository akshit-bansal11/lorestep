import { apiRequest } from "@/lib/api/api-request";
import { titleResponseSchema } from "@/schemas/titles/title";
import type { ApiResult } from "@/types/api/api";
import type { TitleDetails } from "@/types/titles/title";

/** `query` is `refQuery(ref)`. */
export async function fetchTitle(query: string): Promise<ApiResult<TitleDetails>> {
  const result = await apiRequest(`/api/titles?${query}`, titleResponseSchema);
  return result.ok ? { ok: true, data: result.data.data } : result;
}

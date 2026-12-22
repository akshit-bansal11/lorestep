import type { ApiResult } from "@/types/api/api";
import type { Entry } from "@/types/log/entry";

export interface RecentlyDeletedProps {
  onRestore: (entry: Pick<Entry, "id">) => Promise<ApiResult<Entry>>;
}

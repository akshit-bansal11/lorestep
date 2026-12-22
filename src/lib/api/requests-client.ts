import { apiSend } from "@/lib/api/api-request";
import type { ApiResult } from "@/types/api/api";
import type { RequestKind, RequestStatus } from "@/types/requests/request";

export function sendRequest(body: {
  kind: RequestKind;
  message: string;
  path: string;
}): Promise<ApiResult<null>> {
  return apiSend("/api/v1/requests", { method: "POST", json: body });
}

export function changeRequestStatus(id: string, status: RequestStatus): Promise<ApiResult<null>> {
  return apiSend(`/api/v1/requests/${encodeURIComponent(id)}`, {
    method: "PATCH",
    json: { status },
  });
}

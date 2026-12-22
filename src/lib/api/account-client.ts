import { apiRequest, apiSend } from "@/lib/api/api-request";
import { verificationResponseSchema } from "@/schemas/account/verify-email";
import type { ApiResult } from "@/types/api/api";

/** Mail a verification code to the signed-in email. `verified` = nothing was needed. */
export function sendVerificationCode() {
  return apiRequest("/api/v1/account/verify-email/send", verificationResponseSchema, {
    method: "POST",
  });
}

export function confirmVerificationCode(otp: string) {
  return apiRequest("/api/v1/account/verify-email/confirm", verificationResponseSchema, {
    method: "POST",
    json: { otp },
  });
}

/** Erase the account; `confirm` is the email the user typed. */
export function eraseAccount(confirm: string): Promise<ApiResult<null>> {
  return apiSend("/api/v1/account", { method: "DELETE", json: { confirm } });
}

/** Sign one device out by session id. */
export function revokeDeviceSession(id: string): Promise<ApiResult<null>> {
  return apiSend(`/api/v1/account/sessions/${encodeURIComponent(id)}`, { method: "DELETE" });
}

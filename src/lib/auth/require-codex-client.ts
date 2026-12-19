import { HttpError } from "@/lib/http/http-error";
import type { BearerUser } from "@/types/auth/auth";

/** 403 unless the token was issued to Lorestep Codex (game sync, info and prices are Codex-only). */
export function requireCodexClient(user: BearerUser): void {
  if (user.client !== "codex") {
    throw new HttpError(403, "forbidden", "This endpoint is for Lorestep Codex only.");
  }
}

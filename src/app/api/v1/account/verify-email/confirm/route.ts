import type { NextRequest } from "next/server";

import { ACCOUNT_LIMITS } from "@/constants/account/account";
import { RATE_LIMITS } from "@/constants/http/rate-limits";
import { requireSessionUser } from "@/lib/auth/require-session-user";
import { assertSameOrigin } from "@/lib/http/assert-same-origin";
import { enforceRateLimit } from "@/lib/http/enforce-rate-limit";
import { HttpError } from "@/lib/http/http-error";
import { readJson } from "@/lib/http/read-json";
import { fail, ok } from "@/lib/http/respond";
import { verifyCodeSchema } from "@/schemas/account/verify-email";
import { confirmVerificationCode } from "@/services/account/verify-email";

/** Check `{otp}` against the signed-in user's email. Any other body field is ignored. */
export async function POST(request: NextRequest) {
  try {
    const userId = await requireSessionUser(request);
    assertSameOrigin(request);
    await enforceRateLimit(`verify-confirm:${userId}`, RATE_LIMITS.verifyConfirm);
    const body = verifyCodeSchema.safeParse(await readJson(request, ACCOUNT_LIMITS.bodyBytes));
    if (!body.success) {
      throw new HttpError(400, "invalid_body", "Type the code from the email, digits only.");
    }
    return ok(await confirmVerificationCode(body.data.otp));
  } catch (error) {
    return fail(error, request);
  }
}

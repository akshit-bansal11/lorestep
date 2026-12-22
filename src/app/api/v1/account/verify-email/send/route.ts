import type { NextRequest } from "next/server";

import { RATE_LIMITS } from "@/constants/http/rate-limits";
import { requireSessionUser } from "@/lib/auth/require-session-user";
import { assertSameOrigin } from "@/lib/http/assert-same-origin";
import { enforceRateLimit } from "@/lib/http/enforce-rate-limit";
import { fail, ok } from "@/lib/http/respond";
import { sendVerificationCode } from "@/services/account/verify-email";

/**
 * Mail a verification code to the signed-in user's email. The request body is never read: the
 * address comes from the session alone.
 */
export async function POST(request: NextRequest) {
  try {
    const userId = await requireSessionUser(request);
    assertSameOrigin(request);
    await enforceRateLimit(`verify-send:${userId}`, RATE_LIMITS.verifySend);
    return ok(await sendVerificationCode());
  } catch (error) {
    return fail(error, request);
  }
}

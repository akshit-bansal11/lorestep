import type { NextRequest } from "next/server";

import { RATE_LIMITS } from "@/constants/http/rate-limits";
import { REQUEST_LIMITS } from "@/constants/requests/requests";
import { requireSessionAccount } from "@/lib/auth/require-session-account";
import { assertSameOrigin } from "@/lib/http/assert-same-origin";
import { enforceRateLimit } from "@/lib/http/enforce-rate-limit";
import { HttpError } from "@/lib/http/http-error";
import { readJson } from "@/lib/http/read-json";
import { fail, ok } from "@/lib/http/respond";
import { requestCreateSchema } from "@/schemas/requests/request";
import { createRequest } from "@/services/requests/requests-service";

/** Send a request to the owner. Signed-in browser users only, a few an hour. */
export async function POST(request: NextRequest) {
  try {
    const { userId, email } = await requireSessionAccount(request);
    assertSameOrigin(request);
    await enforceRateLimit(`requests:${userId}`, RATE_LIMITS.requestSubmit);
    const body = requestCreateSchema.safeParse(await readJson(request, REQUEST_LIMITS.bodyBytes));
    if (!body.success) throw new HttpError(400, "invalid_body", "Check your request.");
    const { kind, message, path } = body.data;
    await createRequest({ userId, email, kind, message, pagePath: path });
    return ok({ received: true }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}

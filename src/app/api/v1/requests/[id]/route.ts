import type { NextRequest } from "next/server";

import { RATE_LIMITS } from "@/constants/http/rate-limits";
import { REQUEST_LIMITS } from "@/constants/requests/requests";
import { notFoundError, requireAdmin } from "@/lib/auth/require-admin";
import { assertSameOrigin } from "@/lib/http/assert-same-origin";
import { enforceRateLimit } from "@/lib/http/enforce-rate-limit";
import { HttpError } from "@/lib/http/http-error";
import { readJson } from "@/lib/http/read-json";
import { fail, noContent } from "@/lib/http/respond";
import { requestIdSchema, requestStatusSchema } from "@/schemas/requests/request";
import { setRequestStatus } from "@/services/requests/requests-service";
import type { RequestRouteContext } from "@/types/requests/request";

/** Mark a request done, or reopen it. Owner only; everyone else gets 404. */
export async function PATCH(request: NextRequest, { params }: RequestRouteContext) {
  try {
    const userId = await requireAdmin(request);
    assertSameOrigin(request);
    await enforceRateLimit(`requests-inbox:${userId}`, RATE_LIMITS.requestInbox);
    const id = requestIdSchema.safeParse((await params).id);
    if (!id.success) throw notFoundError();
    const body = requestStatusSchema.safeParse(await readJson(request, REQUEST_LIMITS.bodyBytes));
    if (!body.success) throw new HttpError(400, "invalid_body", "Send a status.");
    if (!(await setRequestStatus(id.data, body.data.status))) throw notFoundError();
    return noContent();
  } catch (error) {
    return fail(error);
  }
}

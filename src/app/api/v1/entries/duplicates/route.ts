import type { NextRequest } from "next/server";

import { RATE_LIMITS } from "@/constants/http/rate-limits";
import { ENTRY_LIMITS } from "@/constants/log/entries";
import { guardMutation } from "@/lib/http/guard-mutation";
import { HttpError } from "@/lib/http/http-error";
import { readJson } from "@/lib/http/read-json";
import { fail, ok } from "@/lib/http/respond";
import { duplicateRequestSchema } from "@/schemas/log/duplicate";
import { findDuplicatesFor } from "@/services/log/duplicates-service";

/**
 * Which of the caller's entries a candidate would duplicate. POST because the candidate travels in
 * the body; it only reads. Gated like a mutation: it spends provider quota.
 */
export async function POST(request: NextRequest) {
  try {
    const userId = await guardMutation(request, "entries-dup", RATE_LIMITS.entriesCheck);
    const body = duplicateRequestSchema.safeParse(await readJson(request, ENTRY_LIMITS.bodyBytes));
    if (!body.success) throw new HttpError(400, "invalid_body", "Check the title, kind and ids.");
    return ok({ matches: await findDuplicatesFor(userId, body.data) });
  } catch (error) {
    return fail(error, request);
  }
}

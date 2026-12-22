import { NextResponse } from "next/server";
import { RATE_LIMITS } from "@/constants/http/rate-limits";
import { TITLE_CACHE_CONTROL } from "@/constants/titles/titles";
import { clientIp } from "@/lib/http/client-ip";
import { enforceRateLimit } from "@/lib/http/enforce-rate-limit";
import { HttpError } from "@/lib/http/http-error";
import { fail } from "@/lib/http/respond";
import { getTitleDetails } from "@/lib/titles/title-details";
import { titleQuerySchema } from "@/schemas/titles/title";

/** Poster, synopsis and cast for one watch-order title. Public, so IP-limited (it spends provider quota). */
export async function GET(request: Request) {
  try {
    const ip = clientIp(request.headers);
    if (ip === null) {
      throw new HttpError(403, "ip_unresolved", "This request could not be attributed.");
    }
    await enforceRateLimit(`titles:${ip}`, RATE_LIMITS.titles);

    const ref = titleQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!ref.success) throw new HttpError(400, "invalid_query", "Check the source, kind and id.");

    const data = await getTitleDetails(ref.data);
    if (data === null) throw new HttpError(404, "not_found", "No details found for this title.");
    return NextResponse.json({ data }, { headers: { "cache-control": TITLE_CACHE_CONTROL } });
  } catch (error) {
    return fail(error, request);
  }
}

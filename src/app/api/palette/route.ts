import { listFranchises } from "@/lib/db/queries";
import { ok } from "@/lib/http/respond";
import { toPaletteIndex } from "@/utils/canon/palette-index";

/** Prerendered and revalidated like the pages that open the palette, so no visitor reads the database. */
export const dynamic = "force-static";
export const revalidate = 3600;

/** The jump-to palette's search index, fetched only when the palette opens. */
export async function GET() {
  return ok(toPaletteIndex(await listFranchises()), {
    headers: { "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400" },
  });
}

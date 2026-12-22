import type { Metadata } from "next";
import ImportBanner from "@/components/auth/ImportBanner";
import GamesPalette from "@/components/games/GamesPalette";
import RequestSection from "@/components/requests/RequestSection";
import FilterableCards from "@/components/site/FilterableCards";
import SectionCard from "@/components/site/SectionCard";
import { PAGE_CLASS, PAGE_TITLE_CLASS, PROSE_CLASS } from "@/constants/canon/ui";
import { listFranchises } from "@/lib/db/queries";
import { toCollages } from "@/lib/titles/row-cards";
import { toPaletteIndex } from "@/utils/canon/palette-index";
import { cn } from "@/utils/cn";
import { plural } from "@/utils/plural";
import { pageMetadata } from "@/utils/site/page-metadata";
import { gameRef } from "@/utils/titles/order-refs";

/**
 * Canon data changes when someone edits it, which is rarely, so the page is
 * statically generated and revalidated on a timer rather than queried per
 * visitor. Verify with `next build`: this route must report as static, not as
 * server-rendered on demand.
 */
export const revalidate = 3600;

const TITLE = "Games — Lorestep";
const DESCRIPTION =
  "Connected game franchises sorted by in-universe chronology rather than release order.";

export const metadata: Metadata = pageMetadata(TITLE, DESCRIPTION);

export default async function Page() {
  const franchises = await listFranchises();
  const palette = toPaletteIndex(franchises);
  const collages = await toCollages(
    franchises.map((franchise) => franchise.games.map((game) => gameRef(game))),
  );

  return (
    <main id="main" className={cn(PAGE_CLASS, "flex flex-1 flex-col gap-8 py-12 lg:py-16")}>
      <header className="flex flex-col gap-3">
        <h1 className={PAGE_TITLE_CLASS}>Games</h1>
        <p className={PROSE_CLASS}>
          Connected game franchises sorted by in-universe chronology rather than release order.
        </p>
        <GamesPalette franchises={palette} />
      </header>

      <ImportBanner />

      <FilterableCards
        label="Filter franchises by name"
        names={franchises.map((franchise) => franchise.name)}
      >
        {franchises.map((franchise, index) => {
          const facts = [plural(franchise.games.length, "game")];
          if (franchise.arcs !== undefined && franchise.arcs.length > 0) {
            facts.push(plural(franchise.arcs.length, "storyline"));
          }

          return (
            <li className="contents" key={franchise.id}>
              <SectionCard
                blurb={franchise.scope}
                facts={facts}
                href={`/games/${franchise.id}`}
                posters={collages[index]}
                title={franchise.name}
              />
            </li>
          );
        })}
      </FilterableCards>

      <RequestSection />
    </main>
  );
}

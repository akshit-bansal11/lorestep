import type { Metadata } from "next";
import FilterableCards from "@/components/site/FilterableCards";
import SectionCard from "@/components/site/SectionCard";
import { PAGE_CLASS, PAGE_TITLE_CLASS, PROSE_CLASS } from "@/constants/canon/ui";
import { listScreen } from "@/lib/db/queries";
import { toCollages } from "@/lib/titles/row-cards";
import { cn } from "@/utils/cn";
import { pageMetadata } from "@/utils/site/page-metadata";
import { screenRef } from "@/utils/titles/order-refs";

export const revalidate = 3600;

const TITLE = "Movies & Series — Lorestep";
const DESCRIPTION = "Watch orders across films and series, in in-universe chronology.";

export const metadata: Metadata = pageMetadata(TITLE, DESCRIPTION);

export default async function Page() {
  const franchises = await listScreen();
  const collages = await toCollages(
    franchises.map((franchise) =>
      franchise.entries
        .filter((entry) => entry.kind === "title")
        .map((entry) => screenRef(franchise.id, entry.id)),
    ),
  );

  return (
    <main id="main" className={cn(PAGE_CLASS, "flex flex-1 flex-col gap-8 py-12 lg:py-16")}>
      <header className="flex flex-col gap-3">
        <h1 className={PAGE_TITLE_CLASS}>Movies &amp; Series</h1>
        <p className={PROSE_CLASS}>
          Watch orders in in-universe chronology. Where a chronology interleaves a series with the
          films around it, the placement is shown as its own line rather than folded into a title.
        </p>
      </header>

      <FilterableCards
        label="Filter franchises by name"
        names={franchises.map((franchise) => franchise.title)}
      >
        {franchises.map((franchise, index) => {
          const titles = franchise.entries.filter((entry) => entry.kind === "title").length;
          const facts = [`${titles} titles`];
          if (franchise.groups.length > 0) facts.push(`${franchise.groups.length} blocks`);

          return (
            <li className="contents" key={franchise.id}>
              <SectionCard
                blurb={franchise.description}
                facts={facts}
                href={`/screen/${franchise.id}`}
                posters={collages[index]}
                title={franchise.title}
              />
            </li>
          );
        })}
      </FilterableCards>
    </main>
  );
}

import type { Metadata } from "next";
import { PAGE_CLASS, PAGE_TITLE_CLASS, PROSE_CLASS } from "@/constants/canon/ui";
import { sectionCounts } from "@/lib/db/queries";
import { cn } from "@/utils/cn";

export const revalidate = 3600;

const TITLE = "Books — Lorestep";
const DESCRIPTION = "Reading orders for connected book series. Not yet written.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION },
  // Nothing to read here yet, so it stays out of search results and the sitemap.
  robots: { index: false, follow: true },
};

export default async function Page() {
  const { games, screen } = await sectionCounts();

  return (
    <main id="main" className={cn(PAGE_CLASS, "flex flex-1 flex-col justify-center gap-5 py-16")}>
      <h1 className={PAGE_TITLE_CLASS}>Books</h1>
      <p className={PROSE_CLASS}>
        Reading orders for connected book series will live here. None has been written yet.
      </p>
      <p className="max-w-prose text-[16px] text-faint leading-relaxed">
        Games and Movies &amp; Series are ready: {games.entries} games across {games.franchises}{" "}
        franchises, and {screen.entries} movies and series across {screen.franchises} watch orders.
      </p>
    </main>
  );
}

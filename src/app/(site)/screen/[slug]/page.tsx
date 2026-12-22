import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import SignedOutNote from "@/components/auth/SignedOutNote";
import RequestSection from "@/components/requests/RequestSection";
import ScreenOrder from "@/components/screen/ScreenOrder";
import ScreenTimeline from "@/components/screen/ScreenTimeline";
import { SCREEN_CHIPS } from "@/constants/canon/screen-views";
import {
  CONTROL_CLASS,
  NUM_CLASS,
  PAGE_CLASS,
  PAGE_TITLE_CLASS,
  PROSE_CLASS,
} from "@/constants/canon/ui";
import { listScreen } from "@/lib/db/queries";
import { toRowCards } from "@/lib/titles/row-cards";
import { screenStories } from "@/lib/titles/row-stories";
import { cn } from "@/utils/cn";
import { plural } from "@/utils/plural";
import { screenDescription } from "@/utils/site/franchise-description";
import { pageMetadata } from "@/utils/site/page-metadata";
import { screenCardInfo } from "@/utils/titles/card-info";

export const revalidate = 3600;

/** Prerendered per chronology, so every one is static rather than rendered on
 *  demand. Six routes, all known at build time. */
export async function generateStaticParams() {
  const franchises = await listScreen();
  return franchises.map((franchise) => ({ slug: franchise.id }));
}

async function findFranchise(slug: string) {
  const franchises = await listScreen();
  return franchises.find((franchise) => franchise.id === slug) ?? null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const franchise = await findFranchise(slug);
  if (franchise === null) return { title: "Not found — Lorestep" };

  const titles = franchise.entries.filter((entry) => entry.kind === "title").length;
  return pageMetadata(`${franchise.title} — Lorestep`, screenDescription(franchise.title, titles));
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const franchise = await findFranchise(slug);
  if (franchise === null) notFound();

  const chips = SCREEN_CHIPS[franchise.id];
  const titles = franchise.entries.filter((entry) => entry.kind === "title").length;
  const markers = franchise.entries.length - titles;
  const cards = await toRowCards(
    Object.fromEntries(
      franchise.entries
        .filter((entry) => entry.kind === "title")
        .map((entry) => [entry.id, screenCardInfo(franchise.id, entry)]),
    ),
  );
  const stories = screenStories(franchise);

  return (
    <main id="main" className={cn(PAGE_CLASS, "flex flex-1 flex-col gap-8 py-12 lg:py-16")}>
      <header className="flex flex-col gap-3">
        <Link className={cn(CONTROL_CLASS, "inline-flex w-fit items-center px-3")} href="/screen">
          ← Movies &amp; Series
        </Link>
        <h1 className={PAGE_TITLE_CLASS}>{franchise.title}</h1>
        <p className={cn(NUM_CLASS, "flex flex-wrap items-center gap-x-2 text-[14px] text-faint")}>
          <span>{plural(titles, "title")}</span>
          {markers > 0 ? (
            <>
              <span aria-hidden="true">·</span>
              <span>{plural(markers, "placement note")}</span>
            </>
          ) : null}
          {chips === undefined && franchise.groups.length > 0 ? (
            <>
              <span aria-hidden="true">·</span>
              <span>{plural(franchise.groups.length, "section")}</span>
            </>
          ) : null}
        </p>
        {franchise.description === "" ? null : (
          <p className={PROSE_CLASS}>{franchise.description}</p>
        )}
        <SignedOutNote />
      </header>

      {chips === undefined ? (
        <ScreenTimeline cards={cards} franchise={franchise} stories={stories} />
      ) : (
        <ScreenOrder
          chips={chips}
          // The page shows none of `note`, `impact` or `recommended`, so they are not sent to the browser.
          franchise={{
            ...franchise,
            entries: franchise.entries.map((entry) => ({
              ...entry,
              note: "",
              impact: null,
              recommended: null,
            })),
          }}
          // Title, year and story year are already in `franchise`; only these two are not.
          media={Object.fromEntries(
            Object.entries(cards).map(([id, { info, poster }]) => [id, { ref: info.ref, poster }]),
          )}
          stories={stories}
        />
      )}

      <RequestSection subject={franchise.title} />
    </main>
  );
}

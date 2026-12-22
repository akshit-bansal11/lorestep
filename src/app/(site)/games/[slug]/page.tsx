import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import SignedOutNote from "@/components/auth/SignedOutNote";
import GamesPalette from "@/components/games/GamesPalette";
import GameTimeline from "@/components/games/GameTimeline";
import RequestSection from "@/components/requests/RequestSection";
import {
  CONTROL_CLASS,
  NUM_CLASS,
  PAGE_CLASS,
  PAGE_TITLE_CLASS,
  PROSE_CLASS,
} from "@/constants/canon/ui";
import { listFranchises } from "@/lib/db/queries";
import { toRowCards } from "@/lib/titles/row-cards";
import { toPaletteIndex } from "@/utils/canon/palette-index";
import { cn } from "@/utils/cn";
import { plural } from "@/utils/plural";
import { gamesDescription } from "@/utils/site/franchise-description";
import { pageMetadata } from "@/utils/site/page-metadata";
import { gameCardInfo } from "@/utils/titles/card-info";

export const revalidate = 3600;

export async function generateStaticParams() {
  const franchises = await listFranchises();
  return franchises.map((franchise) => ({ slug: franchise.id }));
}

async function findFranchise(slug: string) {
  const franchises = await listFranchises();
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

  return pageMetadata(
    `${franchise.name} — Lorestep`,
    gamesDescription(franchise.name, franchise.games.length),
  );
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const franchises = await listFranchises();
  const franchise = franchises.find((item) => item.id === slug) ?? null;
  if (franchise === null) notFound();

  const storylines = franchise.arcs?.length ?? 0;
  const cards = await toRowCards(
    Object.fromEntries(franchise.games.map((game) => [game.id, gameCardInfo(game)])),
  );

  return (
    <main id="main" className={cn(PAGE_CLASS, "flex flex-1 flex-col gap-8 py-12 lg:py-16")}>
      <header className="flex flex-col gap-3">
        <Link className={cn(CONTROL_CLASS, "inline-flex w-fit items-center px-3")} href="/games">
          ← Games
        </Link>
        <h1 className={PAGE_TITLE_CLASS}>{franchise.name}</h1>
        <p className={cn(NUM_CLASS, "flex flex-wrap items-center gap-x-2 text-[14px] text-faint")}>
          <span>{plural(franchise.games.length, "game")}</span>
          {storylines > 0 ? (
            <>
              <span aria-hidden="true">·</span>
              <span>{plural(storylines, "storyline")}</span>
            </>
          ) : null}
        </p>
        {franchise.scope === "" ? null : <p className={PROSE_CLASS}>{franchise.scope}</p>}
        {franchise.caveat === "" ? null : <p className={PROSE_CLASS}>{franchise.caveat}</p>}
        <SignedOutNote />
        <GamesPalette franchises={toPaletteIndex(franchises)} />
      </header>

      <GameTimeline cards={cards} franchise={franchise} />

      <RequestSection subject={franchise.name} />
    </main>
  );
}

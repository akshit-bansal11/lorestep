import type { Metadata } from "next";
import Link from "next/link";
import HotkeyList from "@/components/canon/HotkeyList";
import ProseSection from "@/components/site/ProseSection";
import {
  CODE_CLASS,
  PAGE_CLASS,
  PAGE_TITLE_CLASS,
  PROSE_CLASS,
  TEXT_LINK_CLASS,
} from "@/constants/canon/ui";
import { DOCS_SECTIONS } from "@/constants/docs/sections";
import { HOME_WAYS } from "@/constants/home/copy";
import { REPO_URL } from "@/constants/site";
import { cn } from "@/utils/cn";

const TITLE = "Docs — Lorestep";
const DESCRIPTION =
  "How to use Lorestep, its keyboard shortcuts, where its data comes from, how to report a wrong entry, and how to work on the code.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION },
};

export default function Page() {
  return (
    // Contents above the sections on a phone; a sticky sidebar beside them from
    // lg up, with the sections flowing into two columns from xl.
    <main
      id="main"
      className={cn(
        PAGE_CLASS,
        "grid flex-1 grid-cols-1 content-start gap-12 py-16 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-14 lg:py-24 2xl:grid-cols-[15rem_minmax(0,1fr)]",
      )}
    >
      <header className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
        <h1 className={PAGE_TITLE_CLASS}>Docs</h1>
        <nav aria-label="On this page">
          <ol className={cn(PROSE_CLASS, "flex list-decimal flex-col gap-1 pl-5")}>
            {DOCS_SECTIONS.map((section) => (
              <li key={section.id}>
                <a className={TEXT_LINK_CLASS} href={`#${section.id}`}>
                  {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </header>

      <div className="gap-x-14 xl:columns-2">
        <ProseSection className="mb-14 break-inside-avoid" id="using" title="Using the site">
          <p className={PROSE_CLASS}>
            The home page offers three ways in: {HOME_WAYS.map((way) => way.title).join(", ")}. The
            header also links to Games, and the footer to Books, which is empty for now.
          </p>
          <p className={PROSE_CLASS}>
            <strong className="font-medium text-ink">Games</strong> opens on every franchise. Pick
            one (such as <code className={CODE_CLASS}>/games/witcher</code>) to read its storylines
            in order. Each row shows the release year, platform, best version, hours, current price,
            editions and a short synopsis; its title card adds a note on why it sits where it does. Press{" "}
            <kbd className={CODE_CLASS}>Ctrl</kbd> / <kbd className={CODE_CLASS}>⌘ K</kbd> to jump
            to any franchise or game, and signed-in readers can add any row to their library with{" "}
            <code className={CODE_CLASS}>+</code>.
          </p>
          <p className={PROSE_CLASS}>
            <strong className="font-medium text-ink">Movies &amp; Series</strong> lists each
            chronology. Open one for its watch order, grouped into blocks, with placement notes that
            set a run of episodes against the films around it.
          </p>
        </ProseSection>

        <ProseSection
          className="mb-14 break-inside-avoid"
          id="shortcuts"
          title="Keyboard shortcuts"
        >
          <p className={PROSE_CLASS}>Available on the games pages.</p>
          <HotkeyList />
        </ProseSection>

        <ProseSection
          className="mb-14 break-inside-avoid"
          id="data"
          title="Where the data comes from"
        >
          <p className={PROSE_CLASS}>
            The orders, scopes and notes were written for this site. Prices come from
            IsThereAnyDeal, and release years, ratings, genres and time-to-beat for 72 of the games
            come from IGDB; the rest were written by hand and are not checked against a source.{" "}
            <Link className={TEXT_LINK_CLASS} href="/about#sources">
              The full list of sources
            </Link>{" "}
            is on the About page.
          </p>
        </ProseSection>

        <ProseSection
          className="mb-14 break-inside-avoid"
          id="report"
          title="Reporting a wrong entry"
        >
          <p className={PROSE_CLASS}>
            A game in the wrong place, a missing title or a wrong year:{" "}
            <a className={TEXT_LINK_CLASS} href={`${REPO_URL}/issues/new?template=wrong-entry.yml`}>
              open an issue on GitHub
            </a>{" "}
            naming the franchise, the entry, what is wrong, and a source for the order you expect.
            For a security problem, use a{" "}
            <a className={TEXT_LINK_CLASS} href={`${REPO_URL}/security/advisories/new`}>
              private security advisory
            </a>{" "}
            instead.
          </p>
        </ProseSection>

        <ProseSection className="mb-14 break-inside-avoid" id="developers" title="Developers">
          <p className={PROSE_CLASS}>
            Lorestep is a Next.js app in TypeScript, styled with Tailwind CSS, reading a Neon
            Postgres database through Drizzle. The content pages read the database when they are
            built and revalidate hourly, so <code className={CODE_CLASS}>npm run dev</code> and{" "}
            <code className={CODE_CLASS}>npm run build</code> need{" "}
            <code className={CODE_CLASS}>DATABASE_URL</code>. Live prices need{" "}
            <code className={CODE_CLASS}>ITAD_API_KEY</code>; the enrichment script also needs IGDB
            credentials. Every variable is described in{" "}
            <code className={CODE_CLASS}>.env.example</code>.
          </p>
          <p className={PROSE_CLASS}>
            <code className={CODE_CLASS}>npm run check</code> is the gate: it formats, lints,
            type-checks, checks the dataset and runs the unit tests. CI runs the same checks without
            writing, and on <code className={CODE_CLASS}>main</code> also builds the site and runs
            the Playwright suite.
          </p>
          <p className={PROSE_CLASS}>
            The{" "}
            <a className={TEXT_LINK_CLASS} href={`${REPO_URL}/blob/main/docs/DEVELOPMENT.md`}>
              development guide
            </a>{" "}
            covers the scripts, layout, routes and data model, and{" "}
            <a className={TEXT_LINK_CLASS} href={`${REPO_URL}/blob/main/CONTRIBUTING.md`}>
              CONTRIBUTING
            </a>{" "}
            covers setting up and sending a change.
          </p>
        </ProseSection>
      </div>
    </main>
  );
}

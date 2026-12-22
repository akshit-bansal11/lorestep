# Changelog

All notable changes to Lorestep. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html). Lorestep is a website rather than something you install, so a version marks a state of the deployed site.

## [Unreleased]

### Added

- **Email verification** on `/account`: an unverified account can have a code mailed to it and type it in.
- **Attribution** to TMDB and IGDB on `/about`; the footer no longer links the empty Books page.
- **Request form.** Signed-in visitors can ask for a watch order, a change or a feature from the foot of the home, order and franchise pages; the owner reads them at `/account/requests`.
- **Recently deleted** in the library: entries deleted in the last 30 days can be restored.
- A name filter on Movies & Series and Games; branded not-found, error and loading screens.
- Title rows show that they open details, home franchise pills are links, and signed-out visitors are told what an account adds. Prices say in words when they are old or missing.

- **Codex fields are read-only until clicked.** Rating shows as stars (half steps) and folders as labels; clicking opens the editor. "Hide" is now "Archive" in the copy; stored names are unchanged.
- **`/games/[slug]` static timeline pages** built on a shared `Timeline` component, with per-row game editions kept as a native `<details>` disclosure (`Editions (n)`).
- **Signed-in `+` quick-log button** on title rows in `/screen/[slug]` and `/games/[slug]`, opening a dialog to add the entry directly to your library; saving closes it and shows a toast bottom right.
- **Duplicate check on submit** via `POST /api/v1/entries/duplicates` (rate limit key `entriesCheck`, 30/min/user), wired into both the timeline log dialog and the tracker add dialog with "Open it", "Add anyway" and (for unlinked matching games) "Link it to this game".
- **`ci-neon-database` concurrency group** on the CI `e2e` job so branches do not race while reseeding the shared Neon CI branch.
- **Lorestep Codex, in development.** Reads installed games from Steam, Epic and GOG, keeps them in a local library, shows them as a searchable grid and starts them through each store. Folders, smart views, favorites, hiding, ratings and a table view organise the library. Nothing is released. Spec: `docs/CODEX.md`.
- **Codex install and uninstall.** Steam, Epic and GOG games hand off to the store's own dialog. Other stores and your own games have no such button.
- **Codex play sessions and playtime.** Sessions come from process tracking and show total and today's playtime.
- **Codex own games.** Add your own `.exe` or `.msi` as a custom game, with a custom cover stored under `%LOCALAPPDATA%\Lorestep Codex\covers`.
- **Codex run check.** A "will it run" verdict compares this PC's memory, video memory, storage and Windows version with the game's requirements. There is no 0 to 10 score yet.
- **Codex game info, prices and account value**, cached locally, from the Lorestep site and IsThereAnyDeal.
- **Codex sign-in and sync.** OAuth 2.1 with PKCE against Neon Auth on loopback ports 47821 to 47830, the refresh token in Windows Credential Manager, and the library opening offline when a stored session exists. A sync engine pushes marks and pulls changes.
- **Codex providers for Ubisoft Connect, EA app, Battle.net, Xbox, Amazon Games and itch.io.** Unverified on a real device.
- **Codex release workflow.** `.github/workflows/codex-release.yml` builds an unsigned NSIS installer on a `codex-v*` tag. Windows SmartScreen warns on it.
- **A logo.** Two staircases locked into one square: an L stepping down left to right for the story so far, and an accent step for what comes next. It is the favicon, sits in the header and the README, and leads the social preview card that link previews now show.
- **A header on every page**, with the logo, the sections, the current one marked.
- **Issue forms** for a wrong or missing entry, a bug and a feature, and a pull request template. Blank issues are off, and security reports are pointed to a private advisory.
- CONTRIBUTING gains a field-by-field guide to the data.
- **Screenshots in the README**, and a shorter README that leads with why story order matters. The developer material moves, intact, to `docs/DEVELOPMENT.md`, which the Docs page now links.

### Changed

- **`/games` moved into the `(site)` layout** as a static franchise index with the shared header and footer, a trimmed command-palette index and `ImportBanner`; URLs moved from `/games#/<id>` to `/games/<id>`.
- **Production watch orders seeded 2026-12-18** via the Migrate production workflow (run 50311853834), so `/screen` lists 17 chronologies.
- **`ScreenTimeline` now wraps the shared `Timeline` component** through `toScreenBlocks`, matching the games timeline adapter (`toGameBlocks`).
- **The tracker edits in place.** Status, rating, progress, started and completed dates change straight from the table or a card and save at once, with a toast at the bottom right. Clicking a title opens a modal with the cover, year, genres, themes and cast and team with photos; the side panel and the list view are gone.
- **Every screen chronology is rebuilt in true in-universe order and brought up to date through December 2026.** Films and series only: Marvel One-Shots, I Am Groot and Forces of Destiny shorts are gone, and so are unreleased and unannounced placeholders. New: Maul: Shadow Lord, Tales of the Underworld, The Mandalorian and Grogu, Wonder Man, Daredevil: Born Again Season 2, The Punisher: One Last Kill, Spider-Man: Brand New Day, VisionQuest, X-Men '97 Season 2, Marvel Zombies, Supergirl, Lanterns, Clayface and The Rings of Power Season 3. The full Marvel chronology now runs each studio's continuity in its own order, with release and in-universe years in their own fields.
- **Dark only.** The site and Lorestep for Chrome 0.9.0 use Plotline's palette, with Big Shoulders Display, Gloock and Hanken Grotesk, and the light/dark switch is gone. The home page is rebuilt, and `/extension` is new.
- **The site lives at lorestep.akshitbansal.dev.** Its canonical address, sitemap, `robots.txt` and link-preview card all name it, and is-it-canon.vercel.app redirects to it, path for path, whenever that host is attached to the project.
- **Every page uses the width of the screen**, up to 1760px, rather than a 768px column. Wide screens fill with columns and grids instead of longer lines: the home page's headline sits beside its numbers, About flows into two or three columns, Docs gets a sticky contents sidebar with its sections in two columns, a chronology's notes sit beside their titles, and card grids grow to three, four or five across. Type steps up on large screens.
- **A new home page**: a headline and the two ways in, the dataset's counts up front, the three sections, and a three-step "how it works".
- **Chronologies read as a timeline**: a rail through numbered stops that light up on hover, with placement notes set in from it.

### Fixed

- A not-found page under the site's frame shows one header and footer, not two.
- The account page no longer fails when the device list cannot be read, for example a day after signing in; it says what to do, and the rest of the page works.
- The command palette, shortcuts list, game detail and mobile franchise list are real modal dialogs (focus kept inside, background inert, focus returned), and the palette is a labelled combobox with a visible focus ring.
- A skip link and `id="main"` on every page; the active franchise is marked with `aria-current`; the "Every game" view has a heading.
- Clearing all tracked games names the count and offers Undo; a failed CSV copy and price errors are announced.
- Removing a title from a list can be undone; deleting a list shows its title count and asks for its name; the library entry editor stays open when a delete fails and asks before discarding unsaved edits.
- The list add dialog keeps its search when you switch tabs, result buttons keep focus while an add is in flight, and the library search keeps the last rows while it reloads.
- Prices are fetched through the shared API client and validated.
- Stepping back with '[' from "Every game" lands on the last franchise, not the second to last.
- Entrance stagger on data rows is gone, and the longest motion is 400ms.
- The empty Books card on the home page faded its text to 60% opacity, below WCAG AA contrast. It is drawn with a dashed border instead.
- On a phone, the games toolbar's filters could not wrap and pushed the whole page sideways.

### Removed

- **Games logging table UI** (`CanonApp`, filters, sorting, CSV export, hash views and local tracking controls). `ImportBanner` and `PUT /api/v1/entries/game/:gameId` stay for importing old browser marks and sync.

### Security

- Next.js moves to 16.5.2: 16.0.0 to 16.4.4 carry a critical advisory. CI now fails on any high or critical `npm audit` finding.

## [0.2.0] - 2026-10-16

### Added

- **An MIT licence.**
- **A canonical home, lorestep.vercel.app.** The site now declares its origin (`metadataBase`), carries an Open Graph card for shared links, and serves `robots.txt` and a sitemap listing every section and every chronology.
- **An About page** (`/about`): what the site is, how its story order is decided, what it does not do, and where its data comes from.
- **A Docs page** (`/docs`): using the site, the keyboard shortcuts, where the data comes from, how to report a wrong entry, and a section for developers.
- **A footer** on every page but the games view, linking About, Docs, GitHub and the licence. The games header links About and Docs.
- CHANGELOG, CONTRIBUTING and SECURITY.
- **A release workflow.** Pushing a `v*` tag checks the tag against `package.json`, takes that version's section of this file as the notes, and publishes a GitHub Release.

### Changed

- **Renamed to Lorestep.** The name had been written three ways: `is-it-canon`, `isitcanon` and `canonlogy`. The browser storage keys keep their `isitcanon/` prefix, so the progress, prices and theme you saved before the rename are still there after it.
- **is-it-canon.vercel.app redirects to lorestep.vercel.app**, path for path, with a permanent redirect. A link into the games view keeps its place, since the part after `#` survives the redirect.
- The README leads with what the site is for; the developer material follows it.

## [0.1.0] - 2026-09-09

The site as it stood before the rename, under the name isitcanon.

### Added

- **Games.** 126 franchises, 690 games and 104 storylines, each in story order. A grid of every franchise is the front door, a searchable sidebar switches between them, and `Cmd/Ctrl K` jumps to any series or game. Franchises that split into separate storylines, such as Assassin's Creed or Zelda's branching timeline, are broken into sections that can be filtered to one.
- **Tracking.** Play status, device and store per game, kept in the browser and shared between open tabs. Clearing a game's status clears its device and store with it.
- **A game's detail panel**, with its editions and notes.
- **The view in the URL** (`/games#/witcher`), so a reload keeps your place and a link points at one series.
- **Prices from IsThereAnyDeal** for the rows in view, cached in the browser and refreshed in the background once the cache is 30 minutes old. Console rows keep their authored price, because IsThereAnyDeal covers PC storefronts only.
- **Movies & Series.** Six chronologies and 322 titles, with placement notes that set a run of episodes against the films around it.
- **Books**, listed and honestly empty: no dataset has been written.
- A landing page whose section counts are read from the database.
- Light and dark themes, a reduced-motion mode, and keyboard shortcuts for the games view.
- Release years, runtimes, ratings and prices for the original 12 franchises (72 games), pulled from IsThereAnyDeal and IGDB. The 114 franchises added later were written by hand and are not API-checked.

[Unreleased]: https://github.com/akshit-bansal11/lorestep/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/akshit-bansal11/lorestep/compare/542c110...v0.2.0
[0.1.0]: https://github.com/akshit-bansal11/lorestep/tree/542c110

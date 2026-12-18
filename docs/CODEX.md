# Lorestep Codex

The spec for Lorestep Codex (`codex/`): a Windows game library that shows every game from every
store in one window, launches, installs and uninstalls them through each store's own launcher, and
keeps them in folders. Windows 10 and 11 only. Source brief (owner's working doc, 2026-12-18):
https://claude.ai/artifact/QdHR1wPSZzXwqhNFBX5Nv8. Where this file and the code disagree, the
code wins and the gap goes in `DRIFT.md`.

## 1. Principles

1. Drive the official launchers, never replace them. Steam, Epic, GOG and the rest keep doing
   downloads, DRM, updates and cloud saves; Codex tells them what to do.
2. Local files first, network second. Installed games come from each launcher's manifests and the
   registry. The app sits behind the user's Lorestep account (owner decision 2026-12-18), but a
   stored sign-in opens the library offline (section 9, "Account").
3. Zero cost when idle: no service, no polling, no tray process by default.
4. Speed is the feature: every moment in section 8 has a budget.
5. One store failing never breaks the app. Its row shows "Couldn't read Epic" and a Retry.
6. Never touch store-managed files. Codex never deletes a game folder.
7. Never show a number Codex cannot back (ratings, run score).

Not in scope: store, friends, chat, achievements, news, written reviews, recommendations, mods,
cloud-save sync, overlays, emulator front-end, Linux, macOS.

## 2. Stores: what Codex can and cannot do

"Yes" = a known, widely used method. "Verify" = confirmed on a real PC before it ships; until then
the action shows "Open in <store>" instead.

| Store | Find installed | Launch | Install | Uninstall | Owned, not installed |
| --- | --- | --- | --- | --- | --- |
| Steam | Yes: registry `HKCU\Software\Valve\Steam\SteamPath` → `steamapps\libraryfolders.vdf` → `appmanifest_*.acf` | Yes: `steam://rungameid/<appid>` | Yes: `steam://install/<appid>` | Yes: `steam://uninstall/<appid>` | Yes, with the user's Steam Web API key (`IPlayerService/GetOwnedGames`) |
| Epic | Yes: `C:\ProgramData\Epic\EpicGamesLauncher\Data\Manifests\*.item` (JSON) | Yes: `com.epicgames.launcher://apps/<ns>%3A<catalogItemId>%3A<appName>?action=launch&silent=true` | Verify: same URI, `action=install` | Open the Epic library | No (unofficial login only; later, off by default) |
| GOG | Yes: registry `HKLM\SOFTWARE\WOW6432Node\GOG.com\Games\<id>` + `goggame-<id>.info` | Yes: the exe directly (DRM-free), or Galaxy | Verify: open the game in Galaxy | Verify: `unins000.exe` in the game folder | Verify: Galaxy's local database |
| Ubisoft Connect | Yes: registry `HKLM\SOFTWARE\WOW6432Node\Ubisoft\Launcher\Installs\<id>` | Yes: `uplay://launch/<id>/0` | Verify: `uplay://install/<id>` | Verify: `uplay://uninstall/<id>` | No |
| EA app | Verify: registry and EA app files | Verify | EA app only | Windows uninstall entry, else EA app | No |
| Battle.net | Verify: `C:\ProgramData\Battle.net\Agent\product.db` + uninstall entries | Verify: `Battle.net.exe --exec="launch <code>"` | Battle.net only | Battle.net only | No |
| Xbox / Microsoft Store | Verify: Windows package list | Yes: `shell:AppsFolder\<PackageFamilyName>!<AppId>` | Open the Store page | Verify | No |
| Amazon Games | Verify: its local SQLite file | Verify | Amazon app only | Amazon app only | No |
| itch.io | Verify: its local SQLite file | Verify | itch app only | itch app only | No |
| Manual (any file) | The user adds it | Yes: run it | No | Windows uninstall entry, if any | No |

Cannot: download game files for DRM stores; run DRM games without their launcher; uninstall
silently; buy, redeem, sync achievements, friends or cloud saves; know playtime for games started
outside Codex (except Steam's own total and the optional process check in section 3).

Later, optional: Epic and GOG downloads without their launchers through
[Legendary](https://github.com/derrod/legendary) and
[gogdl](https://github.com/Heroic-Games-Launcher/heroic-gogdl), run as separate programs (both
GPL). [Playnite](https://github.com/JosefNemec/Playnite)'s library plugins are the reference for
verifying each store's formats.

## 3. Features (v1)

| Area | Behaviour |
| --- | --- |
| Sidebar | Smart views (All, Installed, Recently played, Favorites, Hidden), one view per store, then the user's folders and sub-folders, any depth |
| Main area | Tiles (cover grid) or table; `Ctrl+1` / `Ctrl+2` |
| Tile size | 10 levels: slider or `Ctrl` + mouse wheel. Level n is `96 + 24 × (n − 1)` px wide (96 to 312), covers 2:3 |
| Table | Title, Platform, Your rating, Run score, Total playtime, Today, Last played, Genre, Size, Installed. Sort by any column; show, hide, resize columns |
| Add to folders | Spotify-style checklist of every folder: tick adds, untick removes, search on top, New folder at the bottom. With several games selected, a box shows a dash when only some are in that folder |
| Your rating | 0.5 to 5 stars in half steps (stored 1 to 10) |
| Game info | Synopsis, genres, themes, modes, developer, publisher, release date, ratings per source, requirements (section 5) |
| Run score | 0 to 10 with confidence and working shown (section 6) |
| Playtime | Total and today, each shown only when above zero. Today resets at local midnight; a session across midnight is split. Total uses Steam's own figure for Steam games when a key is set |
| Hide | Hidden games leave every view except Hidden |
| Custom covers | Image file, clipboard paste, image dropped on the game, or SteamGridDB results; original always restorable |
| Add your own | Drop `.exe`, `.lnk`, `.bat`, `.url` to add a game; drop `.msi` or a setup `.exe` to run it, then pick up the new Windows uninstall entry and offer its exe. Launch arguments and working folder per game |
| Search | Type anywhere; filters per keystroke on title, platform, genre |
| Live updates | File watchers on each store's manifest folder |
| Settings | Stores on or off, path overrides, API keys (Windows Credential Manager), start with Windows (off), hide window while playing (off), track games started outside Codex (off; checks running programs against install folders every 15 s while open) |

Keyboard: type to search, arrows move, `Enter` plays, `Space` opens the info panel, `Shift+F10`
or right-click opens the game menu, `Delete` uninstalls (with confirm), `F2` renames, `Ctrl+N`
new folder, `Ctrl` `+` / `-` tile size.

Uninstall flow: Codex asks once ("Uninstall Hades from Steam? Steam will ask you to confirm."),
then hands off; the game greys out until its manifest is gone.

States: first run (scanning, per-store tick list), empty library, a store failed (error + Retry),
launching, playing, installing (Steam: progress from the `.acf`; others: "Installing in Epic").

## 4. Design

One screen: sidebar left, tiles or table in the middle, info panel sliding in from the right.
Dialogs only for confirms. Tokens: Segoe UI Variable; one warm amber accent, only for Play and
focus; neutral surfaces with the Windows 11 Mica backdrop; dark and light themes following
Windows; spacing 4, 8, 12, 16, 24, 32 px; radius 6 px (covers, buttons) and 10 px (panels); 120 ms
fades only, respecting reduced motion. WCAG 2.2 AA, full keyboard use, visible focus.

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Lorestep Codex  [ Search 412 games...           ]         [Settings] │
├────────────────┬─────────────────────────────────────────────────────┤
│ VIEWS          │ Installed · 87  Sort: Last played v  [Tiles|Table]  │
│  All       412 │ Tile size  1 ─────●──── 10                          │
│  Installed  87 │ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐        │
│  Recent        │ │cover │ │      │ │      │ │      │ │      │        │
│  Favorites     │ │Run 9 │ │Run 10│ │Run 4 │ │Run 8 │ │Run ? │        │
│  Hidden        │ └──────┘ └──────┘ └──────┘ └──────┘ └──────┘        │
│ PLATFORMS      │ Hades    Celeste  Inside   Balatro  Tunic            │
│  Steam     301 │ 42 h     3 h               1 h 5 m                   │
│  Epic       64 │ 1 h today                                           │
│ FOLDERS     +  │                                                     │
│  v Playing now │                                                     │
│      > Co-op   │                                                     │
├────────────────┴─────────────────────────────────────────────────────┤
│ Hades · Steam · 42 h · 1 h today · Run 9   [ Play ]  Folders  ...    │
└──────────────────────────────────────────────────────────────────────┘
```

## 5. Game info and ratings

Cached on disk, refreshed at most weekly, works offline. Each rating keeps its source, scale,
review count and fetch date; ratings are never blended. A missing source is left out, never zero.

| Field | Source |
| --- | --- |
| Synopsis, genres, themes, modes, developer, publisher, release date | IGDB API (Twitch; user's own key; commercial terms: verify) |
| Steam description, genres, requirements, Metacritic | Steam store `appdetails` (no key, undocumented; rate limit: verify) |
| Steam user reviews | Steam `appreviews` |
| Critic scores | Metacritic via Steam, IGDB critic rating, OpenCritic API (terms: verify) |
| GOG description, requirements | GOG product API (verify fields) |
| Other requirements | PCGamingWiki API |

### Prices and account value

Per game, in the info panel and as table columns: current price, full price, and earliest
recorded price. For the library: account value. Prices are in the user's region and currency
(Settings; default from the Windows region).

| Value | Source |
| --- | --- |
| Steam current and full price | Steam store `appdetails` `price_overview`, with `cc=<region>` (no key) |
| Best current price across stores, historical low, price history | IsThereAnyDeal API, user's own key. Registration, terms, rate limits and endpoints: verify in Spike 0 (its docs refuse automated fetching) |
| Earliest recorded price | First entry of IsThereAnyDeal's price history, labelled "earliest recorded (IsThereAnyDeal, since <date>)". Called the release price only when that history starts on the release date |

Account value = the sum over owned paid games of current price, of full price, and of earliest
recorded price, each shown with its currency, region, date, and how many games had no price
("412 games · 37 without a price"). Free games and unpriced games are counted, never summed as
zero. Codex never calls it resale value: games cannot be resold.

Not used: SteamDB. Its FAQ forbids scraping and offers no public API
(https://steamdb.info/faq/, read 2026-12-18).

## 6. Run score

0 to 10; install at 7 or above to run smoothly at recommended settings. Hidden until a benchmark
data licence exists and the score lands in the right band for 9 in 10 games of a 100-game,
5-PC test set measured with PresentMon.

| Score | Meaning |
| --- | --- |
| 9–10 | Well above recommended |
| 7–8 | Meets recommended |
| 5–6 | Between minimum and recommended |
| 3–4 | Near minimum |
| 0–2 | Below minimum or fails a hard requirement |

Steps: read this PC (CPU, GPU via DXGI with its own video memory, the GPU games use on a laptop,
RAM, free disk, Windows version, DirectX level); parse the game's minimum and recommended
requirements; look up each CPU and GPU in `bench.db`; score each part; take the weakest; apply hard
limits (below minimum RAM, video memory, disk, OS, DirectX or a required feature → cap 2; below
recommended RAM or video memory → cap 6); round down.

```rust
/// vs_min, vs_rec: this PC's part divided by the game's part (benchmark numbers).
/// Anchors: 0.5x min = 0, 1x min = 3, 1x rec = 7, 2x rec = 10.
fn part_score(vs_min: f32, vs_rec: f32) -> f32 {
    if vs_min < 1.0 {
        (6.0 * (vs_min - 0.5)).clamp(0.0, 3.0)
    } else if vs_rec < 1.0 {
        3.0 + 4.0 * (vs_min - 1.0) / (vs_min / vs_rec - 1.0)
    } else {
        (7.0 + 3.0 * (vs_rec - 1.0)).min(10.0)
    }
}
```

Confidence: High (all parts matched, requirements parsed) shows the score; Medium (one part
estimated) shows it marked; Low shows no score, only the requirements beside this PC's parts.

**Shipped now: a verdict, not a score.** Until the licence and test set exist, Codex shows
"Below minimum", "Meets minimum" or "Meets recommended", decided only by memory, video memory,
storage and Windows figures (DirectX is listed, not yet probed), with every part listed. CPU and GPU models are shown side
by side and never judged. No score code exists in the tree; the score and `bench.db` arrive only
when the gate above is met.

## 7. Data model

One SQLite file, `%LOCALAPPDATA%\Lorestep Codex\library.db`; covers in `covers\` beside it;
`bench.db` read-only, shipped with each release.

- `games`: id, platform, platform_id, title, title_override, install_dir (NULL = not installed),
  exe, launch_args, work_dir, size_bytes, custom_cover, user_rating (1–10), favorite, hidden,
  steam_playtime_s, igdb_id; UNIQUE (platform, platform_id).
- `sessions`: game_id, started_at, ended_at (unix seconds). Total and today are sums.
- `folders`: id, parent_id (NULL = top), name, position (REAL, fractional ordering).
- `folder_games`: folder_id, game_id, position; cascade on delete.
- `game_info`: game_id, source, data (JSON as received), fetched_at.
- `requirements`: game_id, tier (min | rec), cpu, gpu, ram_mb, vram_mb, disk_mb, os, directx, raw,
  source.
- `prices`: game_id, source (steam | itad), region, currency, current_cents, regular_cents,
  lowest_cents, earliest_cents, earliest_at, fetched_at; refreshed at most daily.
- `settings`: key, value. API keys live in Windows Credential Manager, never here.

A rescan upserts on (platform, platform_id); a game gone from manifests gets `install_dir = NULL`
and keeps its folders and playtime. The run score is computed, never stored.

## 8. Performance budget

Targets, each benchmarked in CI before v1:

| Moment | Target |
| --- | --- |
| Window open to covers shown, 2,000 games | under 400 ms |
| Keystroke to filtered results | under 16 ms |
| Full rescan, all stores, SSD | under 1 s |
| Click Play to hand-off | under 100 ms |
| CPU while idle | 0% |
| Memory while idle | under 150 MB (WebView2 floor: measure) |
| Installer | under 15 MB |

Start-up order: show the window, load the cached library in one query, draw it, rescan in the
background, push only changes.

## 9. Architecture

Tauri 2 shell; a Rust core does every scan, read and launch; the React 19 + TypeScript UI (Vite)
only draws. Each store implements one trait:

```rust
pub trait Provider {
    fn platform(&self) -> Platform;
    fn scan(&self) -> Result<Vec<FoundGame>, ProviderError>; // local files only
    fn launch(&self, game: &Game) -> Result<(), ProviderError>; // usually a store URI
    fn install(&self, game: &Game) -> Result<(), ProviderError>; // the store's own dialog
    fn uninstall(&self, game: &Game) -> Result<(), ProviderError>; // the store's own dialog
    fn watch_paths(&self) -> Vec<std::path::PathBuf>;
}
```

Launching uses `ShellExecuteExW`, following Flick's `crates/index-apps/src/launch.rs`
(https://github.com/akshit-bansal11/flick). DRM stores always launch through their URI, never the
game's exe.

### Account

Sign-in reuses Lorestep for Chrome's OAuth 2.1 authorization code + PKCE flow against Neon Auth
(`docs/EXTENSION.md`, "Sign-in"): same authorize, token and userinfo endpoints, scope
`openid email offline_access`, `resource` on both token requests, one refresh in flight, refresh
60 s early, one retry on 401. Code: `codex/crates/codex-core/src/auth/`.

- Desktop differences: the system browser and a loopback redirect
  `http://127.0.0.1:<port>/callback` (RFC 8252 7.3). The port is the first free one of
  47821 to 47830 (`auth::callback::PORTS`) until Neon is confirmed to accept any loopback port;
  all ten redirect URIs must be registered with the Codex client. The listener binds 127.0.0.1
  only, checks `state`, ends on exactly one valid callback, and times out after 5 minutes.
- Client id: public, not a secret, read at compile time from the `CODEX_OAUTH_CLIENT_ID`
  environment variable. A build without it shows "Sign-in isn't configured in this build."
- Storage: the refresh token lives only in Windows Credential Manager (generic credential
  `Lorestep Codex/refresh`, this user on this PC); the access token only in memory. Neither is
  logged or sent to the WebView; the page sees only the status (`auth://changed`).
- Offline: with a stored refresh token and Lorestep unreachable, the library opens with an
  Offline badge and Codex retries (15 s, doubling to 5 min). A 400 or 401 on refresh deletes the
  credential and signs out.
- Sign out deletes the credential. No revocation request: Neon Auth documents none.
- HTTP: `codex-core/src/net/http.rs`, WinHTTP, https only, never follows redirects, 1 MiB body cap.

## 10. Milestones

| # | Milestone | Done when |
| --- | --- | --- |
| M0 | Bootstrap: `codex/` skeleton, CI job, this file | CI green; an empty window opens; unsigned exe artifact |
| M1 | Library: Steam, Epic, GOG readers, SQLite, tiles, search | Installed games from 3 stores show and launch |
| M2 | Folders: tree, checklist, smart views, favorites, hide, rating, table, 10 tile sizes | Every folder action works by mouse and keyboard |
| M3 | Actions: install/uninstall hand-offs (Steam, Epic, GOG only), watcher, sessions from process tracking, playtime | A Steam install appears live; playtime counts |
| M4 | Own games (`.exe`, `.msi`; platform custom), custom covers in `covers\`, launch arguments | A hand-added game launches and tracks playtime |
| M5 | Game info, ratings, requirements, prices, account value, cache | Info panel filled and cached; account value shown with its unpriced count |
| M6 | Run check: a verdict from this PC against requirements; the 0 to 10 score stays deferred (hidden until licence + test set) | The verdict shows; no score code exists |
| M7 | Ubisoft, EA, Battle.net, Xbox, Amazon, itch.io providers (unverified on a real device) | Each store on its own switch |
| M8 | Release: `codex-release.yml` (tag `codex-v*`) builds an unsigned NSIS installer; the `/codex` page is not built | Tagged release with an installer |

Store readers are tested against synthetic sample files (`.acf`, `.vdf`, `.item`, registry
exports) modelled on the real formats; no real user library goes in the repo.

## Releasing Lorestep Codex

- Set the repository variable `CODEX_OAUTH_CLIENT_ID` first: GitHub → Settings → Secrets and variables → Actions → Variables.
- Bump the version in `codex/Cargo.toml` (`[workspace.package]`) and `codex/package.json`.
- Push tag `codex-vX.Y.Z` from `main`.
- The installer is unsigned, so Windows SmartScreen warns: More info → Run anyway.

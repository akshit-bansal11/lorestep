# Security

Lorestep is a Next.js website with optional accounts, a JSON API under `/api/v1/*` and a Chrome extension that syncs through it. This is what it keeps, what it talks to, and how to report a hole in it. Every route and its gate is listed in [docs/ROUTE-REGISTER.md](docs/ROUTE-REGISTER.md).

## The model

- **Accounts are optional.** Without one, the status, device and store you set per game, the price cache and the theme live in your browser's `localStorage`, under keys beginning `isitcanon/`, and nothing about you is stored on a server. With one (sign-in is handled by Neon Auth, behind the `/api/auth/*` proxy), your library, lists and entries are stored in the database and tied to your account; signing in can import the local marks once. You can export everything and erase the account from `/account`.
- **Sessions use cookies.** The browser session is a Neon Auth cookie. Every state-changing session route also needs a same-origin request and a CSRF token that matches the `__Host-csrf` cookie. No route sends CORS headers.
- **The extension syncs with a bearer token.** Lorestep for Chrome signs in through an OAuth consent page on this site and calls `/api/v1/sync/*` with a short-lived JWT, which the server verifies against Neon Auth's keys. The extension keeps its tokens in the service worker's IndexedDB, out of reach of the content scripts that run on streaming sites; `chrome.storage.local` holds only the sign-in status. A bearer token is refused on every account route.
- **Server routes.** `/api/prices` looks prices up on IsThereAnyDeal with a key that stays on the server (`ITAD_API_KEY`). `/api/v1/*` serves the signed-in library, lists, search and metadata. `/api/cron/enrich` and `/api/cron/purge` are scheduled jobs. The content pages are prerendered from the database at build time.
- **Secrets stay server-side.** `DATABASE_URL` and the provider keys are server-only, never `NEXT_PUBLIC_` variables, and never reach the browser.
- **What the browser does load.** Better Stack's error script, whose application token is public by design: it says where reports go and grants nothing. Vercel Web Analytics, which is a no-op off Vercel.
- **No secrets in the repository.** `.env*` files are ignored by git except `.env.example`, which holds names and no values.
- **Known gap.** There is no nonce-based script CSP yet; the site sends `frame-ancestors 'none'` and the static hardening headers. It is tracked in `OPEN_ITEMS.md`.

## Reporting

Open a [security advisory](https://github.com/akshit-bansal11/lorestep/security/advisories/new) on GitHub; it reaches the maintainer privately. Please do not open a public issue for something exploitable. Expect an acknowledgement within a week.

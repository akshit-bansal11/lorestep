import { withBetterStack } from "@logtail/next";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // No page may be framed (clickjacking, notably the OAuth consent page's Allow button), plus the
  // static hardening headers (SEC-16). SEC-15 (script CSP) is NOT yet met: no nonce CSP is built
  // (OPEN_ITEMS.md, Deferred).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
          },
        ],
      },
    ];
  },
  // The four old chronologies became one page each (PLAN-F); the chip rides in ?view=.
  async redirects() {
    return [
      { source: "/screen/mcu", destination: "/screen/marvel?view=mcu", permanent: true },
      {
        source: "/screen/marvel-chronology",
        destination: "/screen/marvel?view=complete",
        permanent: true,
      },
      { source: "/screen/dceu", destination: "/screen/dc?view=dceu", permanent: true },
      { source: "/screen/dcu", destination: "/screen/dc?view=dcu", permanent: true },
    ];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "image.tmdb.org" },
      { protocol: "https", hostname: "m.media-amazon.com" },
      { protocol: "https", hostname: "ia.media-imdb.com" },
      { protocol: "https", hostname: "img.omdbapi.com" },
      { protocol: "https", hostname: "cdn.myanimelist.net" },
      { protocol: "https", hostname: "myanimelist.net" },
      { protocol: "https", hostname: "images.igdb.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
};

/**
 * Better Stack wraps the build to ship server and edge logs to Telemetry.
 *
 * It reads NEXT_PUBLIC_BETTER_STACK_SOURCE_TOKEN and
 * NEXT_PUBLIC_BETTER_STACK_INGESTING_URL from the environment. Without them the
 * wrapper is a no-op and the build still succeeds, which is what keeps local
 * builds and CI from needing production credentials.
 */
export default withBetterStack(nextConfig);

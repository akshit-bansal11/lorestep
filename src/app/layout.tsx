import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import Observability from "@/components/site/Observability";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/constants/site";
import { displayFont, textFont, titleFont } from "@/lib/fonts";
import { cn } from "@/utils/cn";
import "@/app/globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  // "./" resolves against metadataBase and the page path, so each page names itself.
  alternates: { canonical: "./" },
  // No `url`: every page inherits this block, and a fixed one would point every
  // shared link's card at the home page.
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Matches --tone-canvas, so a mobile browser's chrome runs into the page.
  themeColor: "#0a0a0a",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={cn(displayFont.variable, titleFont.variable, textFont.variable)}>
      <body>
        {children}
        <Observability />
        {/* Vercel Web Analytics. No account, no key and no per-project setup:
            it is enabled by the platform the app already deploys to, and it is
            readable from a session through the Vercel API, which a dashboard-
            gated analytics key is not. It is a no-op off Vercel, so local runs
            and CI stay silent. */}
        <Analytics />
      </body>
    </html>
  );
}

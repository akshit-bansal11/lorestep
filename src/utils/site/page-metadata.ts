import type { Metadata } from "next";
import { SITE_NAME } from "@/constants/site";

/** `src/app/opengraph-image.png`, named here because a page's `openGraph` replaces the root's. */
export const SHARE_IMAGE = {
  url: "/opengraph-image.png",
  width: 1280,
  height: 640,
  alt: SITE_NAME,
} as const;

/** Title, description and a complete share card for one page. */
export function pageMetadata(title: string, description: string): Metadata {
  return {
    title,
    description,
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title,
      description,
      images: [SHARE_IMAGE],
    },
  };
}

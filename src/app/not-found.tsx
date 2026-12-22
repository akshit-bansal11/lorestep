import type { Metadata } from "next";
import SiteFooter from "@/components/site/SiteFooter";
import SiteHeader from "@/components/site/SiteHeader";
import SkipLink from "@/components/site/SkipLink";
import StatusScreen from "@/components/site/StatusScreen";
import { NOT_FOUND_COPY } from "@/constants/status/not-found";

export const metadata: Metadata = { title: NOT_FOUND_COPY.documentTitle };

/** Unknown addresses render in the root layout only, so the site's frame is repeated here. */
export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink />
      <SiteHeader />
      <StatusScreen message={NOT_FOUND_COPY.message} title={NOT_FOUND_COPY.title} />
      <SiteFooter />
    </div>
  );
}

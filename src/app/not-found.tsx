import type { Metadata } from "next";
import SiteFooter from "@/components/site/SiteFooter";
import SiteHeader from "@/components/site/SiteHeader";
import SkipLink from "@/components/site/SkipLink";
import StatusScreen from "@/components/site/StatusScreen";

export const metadata: Metadata = { title: "Not found — Lorestep" };

/** Unknown addresses render in the root layout only, so the site's frame is repeated here. */
export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink />
      <SiteHeader />
      <StatusScreen message="There is nothing at this address." title="Not found" />
      <SiteFooter />
    </div>
  );
}

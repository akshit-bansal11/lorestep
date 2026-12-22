import type { Metadata } from "next";
import StatusScreen from "@/components/site/StatusScreen";
import { NOT_FOUND_COPY } from "@/constants/status/not-found";

export const metadata: Metadata = { title: NOT_FOUND_COPY.documentTitle };

/** `notFound()` from a page here renders inside `(site)/layout.tsx`, which draws the frame. */
export default function NotFound() {
  return <StatusScreen message={NOT_FOUND_COPY.message} title={NOT_FOUND_COPY.title} />;
}

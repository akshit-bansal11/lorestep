"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import RequestForm from "@/components/requests/RequestForm";
import { PROSE_CLASS, SECTION_TITLE_CLASS, TEXT_LINK_CLASS } from "@/constants/canon/ui";
import { REQUEST_COPY } from "@/constants/requests/copy";
import { useSession } from "@/hooks/auth/use-session";

interface RequestSectionProps {
  /** The order the page shows, when it shows one. */
  subject?: string;
}

/**
 * The request form at the foot of a page. The session is read in the browser, so the page around
 * it stays prerendered.
 */
export default function RequestSection({ subject }: RequestSectionProps) {
  const { user, pending } = useSession();
  const path = usePathname();

  return (
    <section aria-labelledby="request-title" className="flex min-h-40 flex-col gap-4 py-8">
      <h2 className={SECTION_TITLE_CLASS} id="request-title">
        {REQUEST_COPY.title}
      </h2>
      {subject === undefined ? null : <p className={PROSE_CLASS}>{REQUEST_COPY.about(subject)}</p>}
      {pending ? null : user === null ? (
        <p className={PROSE_CLASS}>
          {REQUEST_COPY.signedOut}{" "}
          <Link className={TEXT_LINK_CLASS} href={`/sign-in?next=${encodeURIComponent(path)}`}>
            {REQUEST_COPY.signIn}
          </Link>
        </p>
      ) : (
        <RequestForm path={path} />
      )}
    </section>
  );
}

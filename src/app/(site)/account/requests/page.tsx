import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import RequestStatusButton from "@/components/requests/RequestStatusButton";
import { ACCOUNT_BODY_CLASS, ACCOUNT_SECTION_CLASS } from "@/constants/account/classes";
import { APP_TITLE_CLASS, PAGE_CLASS, TEXT_LINK_CLASS } from "@/constants/canon/ui";
import { INBOX_COPY, INBOX_STATUS_LABELS, REQUEST_KIND_LABELS } from "@/constants/requests/copy";
import { REQUEST_STATUSES } from "@/constants/requests/requests";
import { adminDenialReason, isAdmin } from "@/lib/auth/admin";
import { optionalSession } from "@/lib/auth/page-session";
import { requestIdSchema } from "@/schemas/requests/request";
import { listRequests } from "@/services/requests/requests-service";
import { formatDay } from "@/utils/account/format-day";
import { cn } from "@/utils/cn";

/** The title is withheld from everyone else, so a 404 does not name the page. */
export async function generateMetadata(): Promise<Metadata> {
  const signedIn = await optionalSession();
  return {
    ...(isAdmin(signedIn?.user) ? { title: `${INBOX_COPY.title} — Lorestep` } : {}),
    robots: { index: false, follow: false },
  };
}

/** The owner's inbox. Anyone else, signed in or not, gets the ordinary 404. */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[]; after?: string | string[] }>;
}) {
  const signedIn = await optionalSession();
  if (!isAdmin(signedIn?.user)) {
    if (signedIn) console.warn("Inbox denied", { reason: adminDenialReason(signedIn.user) });
    notFound();
  }

  const query = await searchParams;
  const status = query.status === "done" ? "done" : "open";
  const after = requestIdSchema.safeParse(query.after);
  const { rows, next } = await listRequests(status, after.success ? after.data : undefined);
  const href = (value: string) => `/account/requests?status=${value}`;

  return (
    <main
      id="main"
      className={cn(PAGE_CLASS, "flex max-w-3xl flex-1 flex-col gap-6 py-8 lg:py-10")}
    >
      <h1 className={APP_TITLE_CLASS}>{INBOX_COPY.title}</h1>
      <nav aria-label={INBOX_COPY.filter} className="flex gap-4">
        {REQUEST_STATUSES.map((value) => (
          <Link
            aria-current={value === status ? "page" : undefined}
            className={cn(TEXT_LINK_CLASS, "py-2", value === status && "font-semibold")}
            href={href(value)}
            key={value}
          >
            {INBOX_STATUS_LABELS[value]}
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? <p className={ACCOUNT_BODY_CLASS}>{INBOX_COPY.empty}</p> : null}
      <ul className="flex list-none flex-col gap-3 p-0">
        {rows.map((row) => (
          <li className={ACCOUNT_SECTION_CLASS} key={row.id}>
            <p className={ACCOUNT_BODY_CLASS}>
              {REQUEST_KIND_LABELS[row.kind]} ·{" "}
              <time dateTime={row.createdAt.toISOString()}>
                {formatDay(row.createdAt.toISOString())}
              </time>
            </p>
            <p className="whitespace-pre-wrap break-words text-[14px] text-ink">{row.message}</p>
            <p className={cn(ACCOUNT_BODY_CLASS, "break-all")}>
              {INBOX_COPY.from} {row.email}
              {row.emailVerified ? null : (
                <strong className="ml-2 text-ink">{INBOX_COPY.unverified}</strong>
              )}
            </p>
            <p className={cn(ACCOUNT_BODY_CLASS, "break-all")}>
              {INBOX_COPY.page}{" "}
              <Link className={TEXT_LINK_CLASS} href={row.pagePath} prefetch={false}>
                {row.pagePath}
              </Link>
            </p>
            <RequestStatusButton id={row.id} status={row.status} />
          </li>
        ))}
      </ul>
      <div className="flex gap-4">
        {after.success ? (
          <Link className={TEXT_LINK_CLASS} href={href(status)}>
            {INBOX_COPY.newest}
          </Link>
        ) : null}
        {next === null ? null : (
          <Link className={TEXT_LINK_CLASS} href={`${href(status)}&after=${next}`}>
            {INBOX_COPY.older}
          </Link>
        )}
      </div>
    </main>
  );
}

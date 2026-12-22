import type { Metadata } from "next";
import Link from "next/link";
import DeleteAccount from "@/components/account/DeleteAccount";
import DevicesList from "@/components/account/DevicesList";
import ExportButton from "@/components/account/ExportButton";
import ProfileCard from "@/components/account/ProfileCard";
import {
  ACCOUNT_BODY_CLASS,
  ACCOUNT_HEADING_CLASS,
  ACCOUNT_SECTION_CLASS,
} from "@/constants/account/classes";
import { ACCOUNT_COPY } from "@/constants/account/copy";
import { APP_TITLE_CLASS, PAGE_CLASS, TEXT_LINK_CLASS } from "@/constants/canon/ui";
import { INBOX_COPY } from "@/constants/requests/copy";
import { isAdmin } from "@/lib/auth/admin";
import { pageSession } from "@/lib/auth/page-session";
import { readDeviceList } from "@/services/account/sessions";
import { cn } from "@/utils/cn";

export const metadata: Metadata = {
  title: "Account — Lorestep",
  robots: { index: false, follow: false },
};

/**
 * Profile, signed-in sessions, export and erasure. Dynamic by design (it reads the session
 * cookie), like `/library`. Sessions are read on the server, so no session token reaches the
 * browser. The extension holds no server-side session, so it is never listed (PLAN.md N-10).
 */
export default async function Page() {
  const { user, session } = await pageSession("/account");
  const deviceList = await readDeviceList();

  return (
    <main
      id="main"
      className={cn(PAGE_CLASS, "flex max-w-3xl flex-1 flex-col gap-6 py-8 lg:py-10")}
    >
      <h1 className={APP_TITLE_CLASS}>{ACCOUNT_COPY.title}</h1>
      <ProfileCard
        emailVerified={user.emailVerified === true}
        user={{ name: user.name, email: user.email, image: user.image ?? null }}
      />
      <DevicesList currentId={session.id} list={deviceList} />
      {isAdmin(user) ? (
        <section className={ACCOUNT_SECTION_CLASS}>
          <h2 className={ACCOUNT_HEADING_CLASS}>
            <Link className={TEXT_LINK_CLASS} href="/account/requests">
              {INBOX_COPY.link}
            </Link>
          </h2>
          <p className={ACCOUNT_BODY_CLASS}>{INBOX_COPY.linkBody}</p>
        </section>
      ) : null}
      <ExportButton />
      <DeleteAccount email={user.email} />
    </main>
  );
}

"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { CONTROL_CLASS } from "@/constants/canon/ui";
import { cn } from "@/utils/cn";

/** Stands in when the menu's chunk does not load, so the page stays up and the account reachable. */
function AccountLink() {
  return (
    <Link className={cn(CONTROL_CLASS, "inline-flex items-center px-3")} href="/account">
      Account
    </Link>
  );
}

/** The auth client is large, so it loads after the page, behind the same placeholder `pending` shows. */
const AccountMenu = dynamic(
  () => import("@/components/auth/AccountMenu").catch(() => ({ default: AccountLink })),
  {
    ssr: false,
    loading: () => (
      <span aria-hidden="true" className={cn(CONTROL_CLASS, "inline-block w-16 opacity-60")} />
    ),
  },
);

export default function AccountMenuSlot() {
  return <AccountMenu />;
}

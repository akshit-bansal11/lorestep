"use client";

import dynamic from "next/dynamic";
import { CONTROL_CLASS } from "@/constants/canon/ui";
import { cn } from "@/utils/cn";

/** The auth client is large, so it loads after the page, behind the same placeholder `pending` shows. */
const AccountMenu = dynamic(() => import("@/components/auth/AccountMenu"), {
  ssr: false,
  loading: () => (
    <span aria-hidden="true" className={cn(CONTROL_CLASS, "inline-block w-16 opacity-60")} />
  ),
});

export default function AccountMenuSlot() {
  return <AccountMenu />;
}

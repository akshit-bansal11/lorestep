"use client";

import Link from "next/link";
import { AUTH_COPY } from "@/constants/auth/copy";
import { TEXT_LINK_CLASS } from "@/constants/canon/ui";
import { useSession } from "@/hooks/auth/use-session";

const copy = AUTH_COPY.signedOut;

/** One line on what an account adds, for signed-out visitors only. */
export default function SignedOutNote() {
  const { user, pending } = useSession();
  if (pending || user !== null) return null;

  return (
    <p className="text-[14px] text-muted">
      {copy.benefit}{" "}
      <Link className={TEXT_LINK_CLASS} href="/sign-up">
        {copy.link}
      </Link>
    </p>
  );
}

import Link from "next/link";
import type { ReactNode } from "react";
import Logo from "@/components/site/Logo";
import { PAGE_CLASS, PAGE_TITLE_CLASS, PROSE_CLASS, TEXT_LINK_CLASS } from "@/constants/canon/ui";
import { SECTION_LINKS } from "@/constants/site";
import type { StatusScreenProps } from "@/types/site/status-screen";
import { cn } from "@/utils/cn";

/** The one frame for not-found, error and loading: brand, what happened, and ways out. */
export default function StatusScreen({ title, message, role = "status", children }: StatusScreenProps): ReactNode {
  return (
    <main
      className={cn(PAGE_CLASS, "flex flex-1 flex-col items-start justify-center gap-5 py-16")}
      id="main"
    >
      <Logo className="size-10 text-ink" />
      <h1 className={PAGE_TITLE_CLASS}>{title}</h1>
      <p className={PROSE_CLASS} role={role}>
        {message}
      </p>
      {children}
      <nav aria-label="Ways out" className="flex flex-wrap gap-x-5">
        {SECTION_LINKS.map((link) => (
          <Link className={cn(TEXT_LINK_CLASS, "py-1")} href={link.href} key={link.href}>
            {link.label}
          </Link>
        ))}
      </nav>
    </main>
  );
}

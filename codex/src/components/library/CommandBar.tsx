import type { ReactElement } from "react";
import type { CommandBarProps } from "@/types/library/browse-bar";
import ViewHeader from "./ViewHeader";

/** The sticky bar over the games: what you are looking at, search, then view tools. */
export default function CommandBar({
  title,
  count,
  total,
  search,
  children,
}: CommandBarProps): ReactElement {
  return (
    <div className="command-bar">
      <ViewHeader title={title} count={count} total={total} />
      {search}
      <div className="command-bar-tools">{children}</div>
    </div>
  );
}

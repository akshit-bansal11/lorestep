import type { ReactNode } from "react";

export interface FilterableCardsProps {
  /** One name per child, in the same order. */
  names: readonly string[];
  /** The visible label of the field. */
  label: string;
  /** Server-rendered `<li>` cards. */
  children: ReactNode;
}

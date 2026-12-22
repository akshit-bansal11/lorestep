import type { ReactNode } from "react";

export interface StatusScreenProps {
  title: string;
  message: string;
  /** `alert` for an error. */
  role?: "status" | "alert";
  children?: ReactNode;
}

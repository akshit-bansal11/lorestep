import type { ICON_PATHS } from "@/constants/icons";

export type IconName = keyof typeof ICON_PATHS;

export interface IconProps {
  name: IconName;
  className?: string;
}

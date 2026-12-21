import { ICON_PATHS } from "@/constants/icons";
import type { IconProps } from "@/types/common/icon";

/** Decorative icon; the control or text beside it carries the name. */
export default function Icon({ name, className }: IconProps) {
  return (
    <svg
      className={className ? `icon ${className}` : "icon"}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      {ICON_PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

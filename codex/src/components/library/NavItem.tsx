import Icon from "@/components/common/Icon";
import type { NavItemProps } from "@/types/library/components";

/** A rail row; without an icon it shows the label's initial in a badge (store rows). */
export default function NavItem({ label, count, icon, selected, onSelect }: NavItemProps) {
  return (
    <li>
      <button
        type="button"
        className="nav-item"
        aria-current={selected ? "page" : undefined}
        onClick={onSelect}
      >
        {icon ? (
          <Icon name={icon} />
        ) : (
          <span className="nav-badge" aria-hidden="true">
            {label.charAt(0)}
          </span>
        )}
        <span className="nav-label">{label}</span>
        <span className="nav-count">{count}</span>
      </button>
    </li>
  );
}

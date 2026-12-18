import type { SidebarItemProps } from "@/types/library/components";

export default function SidebarItem({ label, count, selected, onSelect }: SidebarItemProps) {
  return (
    <li>
      <button
        type="button"
        className="sidebar-item"
        aria-current={selected ? "page" : undefined}
        onClick={onSelect}
      >
        <span>{label}</span>
        <span className="sidebar-count">{count}</span>
      </button>
    </li>
  );
}

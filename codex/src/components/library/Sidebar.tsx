import { PLATFORM_LABELS } from "@/constants/labels";
import { viewLabel } from "@/lib/library/view-label";
import type { Platform, ViewId } from "@/types/library";
import type { SidebarProps } from "@/types/library/components";
import SidebarItem from "./SidebarItem";
import StoreErrorRow from "./StoreErrorRow";

const VIEWS: readonly ViewId[] = ["all", "installed"];
const PLATFORMS: readonly Platform[] = ["steam", "epic", "gog"];

export default function Sidebar({ view, counts, stores, onSelect, onRetry }: SidebarProps) {
  return (
    <nav className="sidebar" aria-label="Library views">
      <ul className="sidebar-list">
        {VIEWS.map((id) => (
          <SidebarItem
            key={id}
            label={viewLabel(id)}
            count={counts[id]}
            selected={view === id}
            onSelect={() => onSelect(id)}
          />
        ))}
        {PLATFORMS.map((platform) => {
          const error = stores.find((store) => store.platform === platform)?.error ?? null;
          return error === null ? (
            <SidebarItem
              key={platform}
              label={PLATFORM_LABELS[platform]}
              count={counts[platform]}
              selected={view === platform}
              onSelect={() => onSelect(platform)}
            />
          ) : (
            <StoreErrorRow key={platform} platform={platform} error={error} onRetry={onRetry} />
          );
        })}
      </ul>
    </nav>
  );
}

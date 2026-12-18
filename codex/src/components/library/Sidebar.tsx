import FolderTree from "@/components/folders/FolderTree";
import { FOLDERS_HEADING, NEW_FOLDER } from "@/constants/folder-copy";
import { PLATFORM_LABELS, RETRY_LABEL } from "@/constants/labels";
import { viewLabel } from "@/lib/library/view-label";
import type { Platform, ViewId } from "@/types/library";
import type { SidebarProps } from "@/types/library/folder-tree";
import SidebarItem from "./SidebarItem";
import StoreErrorRow from "./StoreErrorRow";

const VIEWS: readonly ViewId[] = ["all", "installed", "hidden"];
const PLATFORMS: readonly Platform[] = ["steam", "epic", "gog"];

export default function Sidebar({
  view,
  counts,
  stores,
  folders,
  folderCounts,
  foldersError,
  openIds,
  newFolderSlot,
  onSelect,
  onToggle,
  onNewFolder,
  onRetry,
  onRetryFolders,
}: SidebarProps) {
  const isSmart = (id: ViewId) => view.kind === "smart" && view.id === id;

  return (
    <nav className="sidebar" aria-label="Library views">
      <section className="sidebar-group">
        <h2 id="sidebar-views" className="sidebar-heading">
          Views
        </h2>
        <ul className="sidebar-list" aria-labelledby="sidebar-views">
          {VIEWS.map((id) => (
            <SidebarItem
              key={id}
              label={viewLabel(id)}
              count={counts[id]}
              selected={isSmart(id)}
              onSelect={() => onSelect({ kind: "smart", id })}
            />
          ))}
        </ul>
      </section>
      <section className="sidebar-group">
        <h2 id="sidebar-platforms" className="sidebar-heading">
          Platforms
        </h2>
        <ul className="sidebar-list" aria-labelledby="sidebar-platforms">
          {PLATFORMS.map((platform) => {
            const error = stores.find((store) => store.platform === platform)?.error ?? null;
            return error === null ? (
              <SidebarItem
                key={platform}
                label={PLATFORM_LABELS[platform]}
                count={counts[platform]}
                selected={isSmart(platform)}
                onSelect={() => onSelect({ kind: "smart", id: platform })}
              />
            ) : (
              <StoreErrorRow key={platform} platform={platform} error={error} onRetry={onRetry} />
            );
          })}
        </ul>
      </section>
      <section className="sidebar-group">
        <div className="sidebar-heading-row">
          <h2 id="sidebar-folders" className="sidebar-heading">
            {FOLDERS_HEADING}
          </h2>
          <button
            type="button"
            className="sidebar-action"
            aria-keyshortcuts="Control+N"
            onClick={onNewFolder}
          >
            {NEW_FOLDER}
          </button>
        </div>
        {newFolderSlot}
        {foldersError === null ? (
          <FolderTree
            folders={folders}
            counts={folderCounts}
            openIds={openIds}
            activeId={view.kind === "folder" ? view.id : null}
            onSelect={(id) => onSelect({ kind: "folder", id })}
            onToggle={onToggle}
          />
        ) : (
          <div role="alert" className="folder-error">
            <span>{foldersError}</span>
            <button type="button" className="store-error-retry" onClick={onRetryFolders}>
              {RETRY_LABEL}
            </button>
          </div>
        )}
      </section>
    </nav>
  );
}

import Icon from "@/components/common/Icon";
import FolderTree from "@/components/folders/FolderTree";
import { ADD_GAME_LABEL } from "@/constants/custom-copy";
import { FOLDERS_HEADING, NEW_FOLDER } from "@/constants/folder-copy";
import { PLATFORM_LABELS, RETRY_LABEL } from "@/constants/labels";
import { APP_TITLE } from "@/constants/library-copy";
import { LIBRARY_HEADING, NAV_LABEL, STORES_HEADING, VIEW_ICONS } from "@/constants/nav";
import { CORE_PLATFORMS, PLATFORMS } from "@/constants/platforms";
import { viewLabel } from "@/lib/library/view-label";
import type { ViewId } from "@/types/library";
import type { NavRailProps } from "@/types/library/folder-tree";
import NavItem from "./NavItem";
import StoreErrorRow from "./StoreErrorRow";

const VIEWS = ["all", "installed", "hidden"] as const;

export default function NavRail({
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
  onAddGame,
  onRetry,
  onRetryFolders,
  account,
}: NavRailProps) {
  const isSmart = (id: ViewId) => view.kind === "smart" && view.id === id;

  return (
    <nav className="nav-rail" aria-label={NAV_LABEL}>
      <h1 className="wordmark">{APP_TITLE}</h1>
      <section className="nav-group">
        <h2 id="nav-library" className="nav-heading">
          {LIBRARY_HEADING}
        </h2>
        <ul className="nav-list" aria-labelledby="nav-library">
          {VIEWS.map((id) => (
            <NavItem
              key={id}
              label={viewLabel(id)}
              count={counts[id]}
              icon={VIEW_ICONS[id]}
              selected={isSmart(id)}
              onSelect={() => onSelect({ kind: "smart", id })}
            />
          ))}
        </ul>
      </section>
      <section className="nav-group">
        <div className="nav-heading-row">
          <h2 id="nav-stores" className="nav-heading">
            {STORES_HEADING}
          </h2>
          <button
            type="button"
            className="button button-icon"
            aria-label={ADD_GAME_LABEL}
            title={ADD_GAME_LABEL}
            onClick={onAddGame}
          >
            <Icon name="plus" />
          </button>
        </div>
        <ul className="nav-list" aria-labelledby="nav-stores">
          {PLATFORMS.map((platform) => {
            const error = stores.find((store) => store.platform === platform)?.error ?? null;
            if (error === null && counts[platform] === 0 && !CORE_PLATFORMS.includes(platform)) {
              return null;
            }
            return error === null ? (
              <NavItem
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
      <section className="nav-group nav-group-folders">
        <div className="nav-heading-row">
          <h2 id="nav-folders" className="nav-heading">
            {FOLDERS_HEADING}
          </h2>
          <button
            type="button"
            className="button button-icon"
            aria-label={NEW_FOLDER}
            title={`${NEW_FOLDER} (Ctrl+N)`}
            aria-keyshortcuts="Control+N"
            onClick={onNewFolder}
          >
            <Icon name="plus" />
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
            <button type="button" className="button" onClick={onRetryFolders}>
              {RETRY_LABEL}
            </button>
          </div>
        )}
      </section>
      <div className="nav-footer">{account}</div>
    </nav>
  );
}

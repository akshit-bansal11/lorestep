import { useEffect, useRef, useState } from "react";
import CustomGameActions from "@/components/custom/CustomGameActions";
import CustomGameDialog from "@/components/custom/CustomGameDialog";
import RemoveGameDialog from "@/components/custom/RemoveGameDialog";
import FolderChecklist from "@/components/folders/FolderChecklist";
import FolderNameForm from "@/components/folders/FolderNameForm";
import FolderToolbar from "@/components/folders/FolderToolbar";
import AboutSection from "@/components/library/AboutSection";
import AccountValue from "@/components/library/AccountValue";
import CommandBar from "@/components/library/CommandBar";
import CoverActions from "@/components/library/CoverActions";
import DetailPane from "@/components/library/DetailPane";
import EmptyState from "@/components/library/EmptyState";
import GameGrid from "@/components/library/GameGrid";
import GameTable from "@/components/library/GameTable";
import HiddenNotice from "@/components/library/HiddenNotice";
import HideButton from "@/components/library/HideButton";
import InstallButton from "@/components/library/InstallButton";
import LayoutToggle from "@/components/library/LayoutToggle";
import NavRail from "@/components/library/NavRail";
import PriceSection from "@/components/library/PriceSection";
import RatingField from "@/components/library/RatingField";
import RunCheckSection from "@/components/library/RunCheckSection";
import SearchBox from "@/components/library/SearchBox";
import SortSelect from "@/components/library/SortSelect";
import TileSizeSlider from "@/components/library/TileSizeSlider";
import UninstallDialog from "@/components/library/UninstallDialog";
import { CREATE_FOLDER, FOLDER_NAME_LABEL } from "@/constants/folder-copy";
import { DEFAULT_TILE_LEVEL } from "@/constants/grid";
import {
  ALL_VIEW,
  LAYOUT_SETTING_KEY,
  TILE_LEVEL_SETTING_KEY,
  VIEW_SETTING_KEY,
} from "@/constants/library";
import { SKIP_LINK_LABEL } from "@/constants/library-copy";
import { FOLDER_TREE_SELECTOR, TEXT_FIELD_SELECTOR } from "@/constants/shell";
import { useFolders } from "@/hooks/folders/use-folders";
import { useBrowse } from "@/hooks/library/use-browse";
import { useCustomGames } from "@/hooks/library/use-custom-games";
import { useLibrary } from "@/hooks/library/use-library";
import { useSavedSetting } from "@/hooks/library/use-saved-setting";
import { useShortcuts } from "@/hooks/library/use-shortcuts";
import { useContextMenu } from "@/hooks/shell/use-context-menu";
import { folderMenu } from "@/lib/folders/folder-menu";
import { gameMenu } from "@/lib/library/game-menu";
import { isHandoffPlatform } from "@/lib/library/is-handoff-platform";
import { nextSort } from "@/lib/library/sort-by-column";
import { tileId } from "@/lib/library/tile-id";
import { clampLevel, parseTileLevel } from "@/lib/library/tile-level";
import { decodeView, encodeView } from "@/lib/library/view";
import { menuTarget } from "@/lib/shell/menu-target";
import type { Game, View } from "@/types/library";
import type { Layout, SortState } from "@/types/library/browse";
import type { FolderAction, FolderMode } from "@/types/library/folder-toolbar";
import type { HiddenGame } from "@/types/library/game-actions";
import type { AppProps } from "@/types/shell/app";

const DEFAULT_SORT: SortState = { column: "title", direction: "asc" };

function decodeLayout(raw: string): Layout | null {
  return raw === "tiles" || raw === "table" ? raw : null;
}

export default function App({ account }: AppProps) {
  const {
    state,
    retryScan,
    play,
    setRating,
    setHidden,
    install,
    uninstall,
    addCustom,
    editCustom,
    removeCustom,
    changeCover,
    clearCover,
  } = useLibrary();
  const folders = useFolders();
  const [view, setView] = useSavedSetting(VIEW_SETTING_KEY, ALL_VIEW, decodeView, encodeView);
  const [layout, setLayout] = useSavedSetting<Layout>(
    LAYOUT_SETTING_KEY,
    "tiles",
    decodeLayout,
    String,
  );
  const [tileLevel, setTileLevel] = useSavedSetting<number>(
    TILE_LEVEL_SETTING_KEY,
    DEFAULT_TILE_LEVEL,
    parseTileLevel,
    String,
  );
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [sort, setSort] = useState<SortState>(DEFAULT_SORT);
  const [expanded, setExpanded] = useState<ReadonlySet<number>>(new Set());
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [notice, setNotice] = useState<HiddenGame | null>(null);
  const [menuError, setMenuError] = useState("");
  const [uninstalling, setUninstalling] = useState<Game | null>(null);
  const [folderAction, setFolderAction] = useState<FolderAction | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const ready = state.phase === "ready" ? state : null;
  const browse = useBrowse({
    library: state,
    foldersState: folders.state,
    view,
    query,
    sort,
    expanded,
    selectedId,
  });
  const { visible, selectedGame, activeFolder } = browse;
  const customGames = useCustomGames({
    games: ready ? ready.games : [],
    addCustom,
    editCustom,
    removeCustom,
    onError: setMenuError,
    onAdded: () => selectView({ kind: "smart", id: "custom" }),
    onRemoved: (id) => {
      if (selectedId === id) setSelectedId(null);
      folders.reload();
    },
  });

  useShortcuts({
    "layout-tiles": () => setLayout("tiles"),
    "layout-table": () => setLayout("table"),
    "tile-larger": () => setTileLevel(clampLevel(tileLevel + 1)),
    "tile-smaller": () => setTileLevel(clampLevel(tileLevel - 1)),
    "new-folder": () => setCreatingFolder(true),
    "focus-search": () => {
      searchRef.current?.focus();
      searchRef.current?.select();
    },
    "rename-folder": () => openFolderFromTree("rename"),
    "delete-folder": () => openFolderFromTree("delete"),
  });

  function selectView(next: View) {
    setView(next);
    setFolderAction(null);
  }

  function openFolderAction(id: number, mode: FolderMode) {
    setView({ kind: "folder", id });
    setFolderAction({ id, mode });
  }

  // F2 and Delete act on the selected folder only while the folder tree has focus.
  function openFolderFromTree(mode: FolderMode) {
    if (activeFolder && document.activeElement?.closest(FOLDER_TREE_SELECTOR)) {
      openFolderAction(activeFolder.id, mode);
    }
  }

  useContextMenu((target) => {
    const hit = menuTarget(target);
    if (hit?.kind === "folder") {
      selectView({ kind: "folder", id: hit.id });
      return folderMenu((mode) => openFolderAction(hit.id, mode));
    }
    const game = hit === null ? undefined : visible.find((entry) => entry.id === hit.id);
    if (!game) return null;
    selectGame(game.id);
    return gameMenu(game, browse.folders, browse.memberships, {
      play,
      install: (id) => reportMenu(install(id)),
      uninstall: () => setUninstalling(game),
      setMembership: (folderId, gameId, member) =>
        reportMenu(folders.setMembership(folderId, gameId, member)),
      setRating: (id, rating) => reportMenu(setRating(id, rating)),
      setHidden: (id, hidden) => reportMenu(toggleHidden(id, hidden)),
      edit: customGames.openEdit,
      remove: customGames.openRemove,
      changeCover: (id) => reportMenu(changeCover(id)),
      resetCover: (id) => reportMenu(clearCover(id)),
    });
  });

  useEffect(() => {
    searchRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      const printable = event.key.length === 1 && event.key !== " ";
      if (!printable || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest(TEXT_FIELD_SELECTOR)) return;
      searchRef.current?.focus();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function focusGrid() {
    const target = selectedGame ?? visible[0];
    if (target) document.getElementById(tileId(target.id))?.focus();
  }

  function selectGame(id: number) {
    setSelectedId(id);
    setNotice(null);
  }

  // Closing the pane returns focus to the games, where the selection was.
  function closeDetails() {
    const id = selectedId;
    setSelectedId(null);
    if (id !== null) document.getElementById(tileId(id))?.focus();
  }

  function toggleFolder(id: number) {
    setExpanded((open) => {
      const next = new Set(open);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  async function createFolder(parentId: number | null, name: string) {
    const message = await folders.create(parentId, name);
    if (message === null && parentId !== null) setExpanded((open) => new Set(open).add(parentId));
    return message;
  }

  async function deleteFolder(id: number) {
    const message = await folders.remove(id);
    if (message === null) searchRef.current?.focus();
    return message;
  }

  // A menu has no control of its own to show an error next to, so it goes to the detail pane.
  function reportMenu(result: Promise<string | null>) {
    result.then((message) => setMenuError(message ?? ""));
  }

  async function toggleHidden(id: number, hidden: boolean) {
    const title = visible.find((game) => game.id === id)?.title ?? "";
    const message = await setHidden(id, hidden);
    if (message === null && hidden) {
      setNotice({ id, title });
      searchRef.current?.focus();
    }
    return message;
  }

  async function undoHide(id: number) {
    if ((await setHidden(id, false)) === null) setNotice(null);
  }

  return (
    <>
      <a className="skip-link" href="#games">
        {SKIP_LINK_LABEL}
      </a>
      <div className="app">
        <NavRail
          view={browse.activeView}
          counts={browse.counts}
          stores={ready ? ready.stores : []}
          folders={browse.folders}
          folderCounts={browse.folderCounts}
          foldersError={browse.foldersError}
          openIds={browse.openIds}
          newFolderSlot={
            creatingFolder && (
              <FolderNameForm
                label={FOLDER_NAME_LABEL}
                initial=""
                submitLabel={CREATE_FOLDER}
                onSubmit={(name) => createFolder(null, name)}
                onDone={() => setCreatingFolder(false)}
              />
            )
          }
          onSelect={selectView}
          onToggle={toggleFolder}
          onNewFolder={() => setCreatingFolder(true)}
          onAddGame={customGames.openAdd}
          onRetry={retryScan}
          onRetryFolders={folders.reload}
          account={
            <>
              {ready && <AccountValue games={ready.games} />}
              {account}
            </>
          }
        />
        <div className="layer">
          <main id="games" tabIndex={-1} className="main">
            <CommandBar
              title={browse.title}
              count={visible.length}
              total={browse.total}
              search={
                <SearchBox
                  value={query}
                  count={browse.games.length}
                  inputRef={searchRef}
                  onChange={setQuery}
                  onArrowDown={focusGrid}
                />
              }
            >
              <SortSelect sort={sort} onChange={setSort} />
              <LayoutToggle layout={layout} onChange={setLayout} />
              {layout === "tiles" && <TileSizeSlider level={tileLevel} onChange={setTileLevel} />}
            </CommandBar>
            {activeFolder && (
              <FolderToolbar
                key={activeFolder.id}
                folder={activeFolder}
                folders={browse.folders}
                memberships={browse.memberships}
                mode={folderAction?.id === activeFolder.id ? folderAction.mode : "idle"}
                onModeChange={(mode) => setFolderAction({ id: activeFolder.id, mode })}
                onCreate={createFolder}
                onRename={folders.rename}
                onMove={folders.move}
                onDelete={deleteFolder}
              />
            )}
            {browse.kind ? (
              <EmptyState
                kind={browse.kind}
                query={query}
                message={state.phase === "failed" ? state.message : (ready?.scanError ?? "")}
                onClearSearch={() => setQuery("")}
              />
            ) : layout === "table" ? (
              <GameTable
                games={visible}
                selectedId={selectedId}
                sort={sort}
                onSort={(column) => setSort(nextSort(sort, column))}
                onSelect={selectGame}
                onPlay={play}
              />
            ) : (
              <GameGrid
                games={visible}
                selectedId={selectedId}
                tileLevel={tileLevel}
                onTileLevelChange={setTileLevel}
                onSelect={selectGame}
                onPlay={play}
              />
            )}
            {notice && <HiddenNotice title={notice.title} onUndo={() => undoHide(notice.id)} />}
            {uninstalling && (
              <UninstallDialog
                key={uninstalling.id}
                game={uninstalling}
                onConfirm={uninstall}
                onClose={() => setUninstalling(null)}
              />
            )}
          </main>
          {selectedGame && (
            <DetailPane
              game={selectedGame}
              launch={ready ? ready.launch : { status: "idle" }}
              error={menuError}
              onPlay={play}
              onClose={closeDetails}
            >
              <div className="pane-row">
                <RatingField key={selectedGame.id} game={selectedGame} onChange={setRating} />
                <HideButton game={selectedGame} onToggle={toggleHidden} />
                {isHandoffPlatform(selectedGame.platform) && (
                  <InstallButton
                    game={selectedGame}
                    onInstall={install}
                    onUninstall={setUninstalling}
                  />
                )}
              </div>
              <CoverActions
                key={selectedGame.id}
                game={selectedGame}
                onChange={changeCover}
                onReset={clearCover}
              />
              {selectedGame.platform === "custom" && (
                <CustomGameActions
                  game={selectedGame}
                  onEdit={customGames.openEdit}
                  onRemove={customGames.openRemove}
                />
              )}
              <FolderChecklist
                key={selectedGame.id}
                game={selectedGame}
                folders={browse.folders}
                memberships={browse.memberships}
                onToggle={folders.setMembership}
                onCreate={(name, gameId) => folders.create(null, name, gameId)}
              />
              <AboutSection key={selectedGame.id} game={selectedGame} />
              <PriceSection key={selectedGame.id} game={selectedGame} />
              <RunCheckSection key={selectedGame.id} game={selectedGame} />
            </DetailPane>
          )}
          {customGames.dialog && (
            <CustomGameDialog
              key={customGames.dialog.id ?? "new"}
              initial={customGames.dialog.initial}
              onBrowse={customGames.browse}
              onSubmit={customGames.submit}
              onClose={customGames.closeDialog}
            />
          )}
          {customGames.removing && (
            <RemoveGameDialog
              game={customGames.removing}
              onConfirm={customGames.confirmRemove}
              onClose={customGames.closeRemove}
            />
          )}
        </div>
      </div>
    </>
  );
}

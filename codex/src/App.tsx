import { useEffect, useRef, useState } from "react";
import ActionBar from "@/components/library/ActionBar";
import EmptyState from "@/components/library/EmptyState";
import GameGrid from "@/components/library/GameGrid";
import SearchBox from "@/components/library/SearchBox";
import Sidebar from "@/components/library/Sidebar";
import ViewHeader from "@/components/library/ViewHeader";
import { DEFAULT_TILE_LEVEL } from "@/constants/grid";
import { ALL_VIEW, VIEW_SETTING_KEY } from "@/constants/library";
import { APP_TITLE, SKIP_LINK_LABEL } from "@/constants/library-copy";
import { useLibrary } from "@/hooks/library/use-library";
import { useSavedSetting } from "@/hooks/library/use-saved-setting";
import { emptyKind } from "@/lib/library/empty-kind";
import { searchGames } from "@/lib/library/search-games";
import { tileId } from "@/lib/library/tile-id";
import { decodeView, encodeView } from "@/lib/library/view";
import { viewCounts, viewGames } from "@/lib/library/view-games";
import { viewLabel } from "@/lib/library/view-label";
import type { Game } from "@/types/library";

const NO_GAMES: Game[] = [];
const TEXT_FIELD = "input, textarea, select, [contenteditable]";

export default function App() {
  const { state, retryScan, play } = useLibrary();
  const [view, setView] = useSavedSetting(VIEW_SETTING_KEY, ALL_VIEW, decodeView, encodeView);
  // Folder views are wired in step 18; until then they show the whole library.
  const viewId = view.kind === "smart" ? view.id : "all";
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [tileLevel, setTileLevel] = useState(DEFAULT_TILE_LEVEL);
  const searchRef = useRef<HTMLInputElement>(null);

  const ready = state.phase === "ready" ? state : null;
  const games = ready ? ready.games : NO_GAMES;
  const inView = viewGames(games, viewId);
  const visible = searchGames(inView, query);
  const counts = viewCounts(games);
  const selectedGame = visible.find((game) => game.id === selectedId) ?? null;
  const kind = emptyKind(state, visible.length, query, false);

  useEffect(() => {
    searchRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      const printable = event.key.length === 1 && event.key !== " ";
      if (!printable || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest(TEXT_FIELD)) return;
      searchRef.current?.focus();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function focusGrid() {
    const target = visible.find((game) => game.id === selectedId) ?? visible[0];
    if (target) document.getElementById(tileId(target.id))?.focus();
  }

  return (
    <>
      <a className="skip-link" href="#games">
        {SKIP_LINK_LABEL}
      </a>
      <div className="app">
        <header className="topbar">
          <h1 className="app-title">{APP_TITLE}</h1>
          <SearchBox
            value={query}
            count={games.length}
            inputRef={searchRef}
            onChange={setQuery}
            onArrowDown={focusGrid}
          />
        </header>
        <Sidebar
          view={viewId}
          counts={counts}
          stores={ready ? ready.stores : []}
          onSelect={(id) => setView({ kind: "smart", id })}
          onRetry={retryScan}
        />
        <main id="games" tabIndex={-1} className="main">
          <ViewHeader title={viewLabel(viewId)} count={visible.length} total={inView.length} />
          {kind ? (
            <EmptyState
              kind={kind}
              query={query}
              message={state.phase === "failed" ? state.message : (ready?.scanError ?? "")}
              onClearSearch={() => setQuery("")}
            />
          ) : (
            <GameGrid
              games={visible}
              selectedId={selectedId}
              tileLevel={tileLevel}
              onTileLevelChange={setTileLevel}
              onSelect={setSelectedId}
              onPlay={play}
            />
          )}
        </main>
        <ActionBar
          game={selectedGame}
          launch={ready ? ready.launch : { status: "idle" }}
          onPlay={play}
        />
      </div>
    </>
  );
}

"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import OptionSelect from "@/components/canon/OptionSelect";
import EntryEditor from "@/components/log/EntryEditor";
import KindTabs from "@/components/log/KindTabs";
import LibraryTable from "@/components/log/LibraryTable";
import SearchAddDialog from "@/components/log/SearchAddDialog";
import StatusSelect from "@/components/log/StatusSelect";
import ToastRegion from "@/components/log/ToastRegion";
import ViewSwitcher from "@/components/log/ViewSwitcher";
import { APP_TITLE_CLASS, PAGE_CLASS } from "@/constants/canon/ui";
import { LOG_CONTROL_CLASS, LOG_PRIMARY_CLASS } from "@/constants/log/classes";
import { KIND_NAMES, LIBRARY_COPY } from "@/constants/log/copy";
import { SORT_CHOICES, SORT_DEFAULT_LABEL, UNDO_WINDOW_SEC } from "@/constants/log/library";
import { CANONICAL_STATUSES } from "@/constants/log/statuses";
import { useLibrary } from "@/hooks/log/use-library";
import { useOnline } from "@/hooks/log/use-online";
import type { Entry } from "@/types/log/entry";
import type { LocalPatch } from "@/types/log/library";
import { cn } from "@/utils/cn";
import { failureMessage } from "@/utils/log/failure-message";
import {
  getLibraryViewSnapshot,
  getServerLibraryViewSnapshot,
  subscribeLibraryView,
} from "@/utils/log/library-view-store";
import { isMediaKind } from "@/utils/log/media-kind";
import { pick } from "@/utils/log/pick";
import { showToast } from "@/utils/log/toast-store";

const copy = LIBRARY_COPY;
const SORT_IDS = SORT_CHOICES.map((option) => option.id);

/** The signed-in media log: filters, the list, the editor drawer and the add dialog. */
export default function LibraryApp() {
  const library = useLibrary();
  const online = useOnline();
  const view = useSyncExternalStore(
    subscribeLibraryView,
    getLibraryViewSnapshot,
    getServerLibraryViewSnapshot,
  );
  const [editing, setEditing] = useState<Entry | null>(null);
  const [adding, setAdding] = useState(false);
  const { filters, create, update, remove, restore, setKind, setStatus, setSearch } = library;

  const closeEditor = useCallback(() => setEditing(null), []);
  const closeAdd = useCallback(() => setAdding(false), []);

  async function undoDelete(entry: Entry): Promise<void> {
    const result = await restore(entry);
    if (result.ok) {
      showToast({
        key: "restore",
        text: copy.remove.restored.replace("{title}", entry.title),
        tone: "success",
      });
      return;
    }
    showToast({
      key: "restore",
      text: failureMessage(result.failure),
      tone: "error",
      onUndo: () => undoDelete(entry),
    });
  }

  async function save(entry: Entry, patch: LocalPatch) {
    const result = await update(entry, patch);
    if (result.ok) {
      showToast({
        key: "save",
        text: copy.editor.saved.replace("{title}", entry.title),
        tone: "success",
      });
    }
    return result;
  }

  const saveCell = useCallback(
    async (entry: Entry, patch: LocalPatch) => {
      const result = await update(entry, patch);
      const ok = result.ok;
      showToast({
        key: "cell-save",
        text: (ok ? copy.editor.saved : copy.cells.saveFailed).replace("{title}", entry.title),
        tone: ok ? "success" : "error",
      });
    },
    [update],
  );

  // The editor closes only once the server agreed; on a failure it stays open and shows why.
  async function deleteEntry(entry: Entry) {
    const result = await remove(entry);
    if (!result.ok) return result;
    setEditing(null);
    showToast({
      text: copy.remove.done
        .replace("{title}", entry.title)
        .replace("{sec}", String(UNDO_WINDOW_SEC)),
      tone: "success",
      onUndo: () => undoDelete(entry),
    });
    return result;
  }

  function added(entry: Entry, partial: boolean) {
    setAdding(false);
    setStatus("");
    setSearch("");
    const kind = isMediaKind(entry.kind) ? entry.kind : filters.kind;
    setKind(kind);
    const template = partial ? copy.addDialog.partial : copy.addDialog.added;
    const text = template.replace("{title}", entry.title).replace("{kind}", KIND_NAMES[kind]);
    showToast({ key: "add", text, tone: "success" });
  }

  function clearFilters() {
    setStatus("");
    setSearch("");
  }

  return (
    <main id="main" className={cn(PAGE_CLASS, "flex flex-1 flex-col gap-4 py-8 lg:py-10")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={APP_TITLE_CLASS}>{copy.title}</h1>
        <button className={LOG_PRIMARY_CLASS} onClick={() => setAdding(true)} type="button">
          {copy.add}
        </button>
      </div>

      <KindTabs onChange={setKind} value={filters.kind} />

      <div className="flex flex-wrap items-center gap-2">
        <label className="min-w-0 flex-1 basis-48">
          <span className="sr-only">{copy.searchLabel}</span>
          <input
            autoComplete="off"
            className={cn(LOG_CONTROL_CLASS, "w-full")}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={copy.searchPlaceholder}
            type="search"
            value={library.search}
          />
        </label>
        <StatusSelect
          kind={filters.kind}
          label={copy.statusFilter}
          onChange={(value) => setStatus(pick(CANONICAL_STATUSES, value) ?? "")}
          placeholder={copy.allStatuses}
          value={filters.status}
        />
        <OptionSelect
          label={copy.sortLabel}
          onChange={(value) => library.setSort(pick(SORT_IDS, value) ?? "updated")}
          options={SORT_CHOICES}
          placeholder={SORT_DEFAULT_LABEL}
          value={library.sort === "updated" ? "" : library.sort}
        />
        <ViewSwitcher view={view} />
      </div>

      <div aria-live="polite" role="status">
        {!online && (
          <p className="rounded-card bg-accent-soft px-4 py-2 text-[13px] text-ink">
            {copy.offline.banner}
          </p>
        )}
      </div>

      <LibraryTable
        failure={library.failure}
        filtered={filters.status !== "" || filters.q !== ""}
        hasMore={library.hasMore}
        items={library.items}
        kind={filters.kind}
        loading={library.loading}
        refreshing={library.refreshing}
        loadingMore={library.more.loading}
        moreFailure={library.more.failure}
        onAdd={() => setAdding(true)}
        onClearFilters={clearFilters}
        onLoadMore={library.loadMore}
        onOpen={setEditing}
        onRetry={library.reload}
        onSave={saveCell}
        view={view}
      />

      <EntryEditor entry={editing} onClose={closeEditor} onDelete={deleteEntry} onSave={save} />
      <SearchAddDialog
        defaultKind={filters.kind}
        onAdded={added}
        onClose={closeAdd}
        onCreate={create}
        open={adding}
      />
      <ToastRegion />
    </main>
  );
}

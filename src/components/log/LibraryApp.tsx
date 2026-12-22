"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import OptionSelect from "@/components/canon/OptionSelect";
import KindTabs from "@/components/log/KindTabs";
import LibraryTable from "@/components/log/LibraryTable";
import RecentlyDeleted from "@/components/log/RecentlyDeleted";
import EntryModal from "@/components/log/modal/EntryModal";
import SearchAddDialog from "@/components/log/SearchAddDialog";
import StatusSelect from "@/components/log/StatusSelect";
import ToastRegion from "@/components/log/ToastRegion";
import ViewSwitcher from "@/components/log/ViewSwitcher";
import { APP_TITLE_CLASS, PAGE_CLASS } from "@/constants/canon/ui";
import { LOG_CONTROL_CLASS, LOG_PRIMARY_CLASS } from "@/constants/log/classes";
import { KIND_NAMES, LIBRARY_COPY } from "@/constants/log/copy";
import { SORT_CHOICES, SORT_DEFAULT_LABEL, UNDO_WINDOW_SEC } from "@/constants/log/library";
import { ARCHIVED_FILTER, CANONICAL_STATUSES } from "@/constants/log/statuses";
import { useLibrary } from "@/hooks/log/use-library";
import { useOnline } from "@/hooks/log/use-online";
import { useOpenParam } from "@/hooks/log/use-open-param";
import { fetchEntry } from "@/lib/api/entry-detail-client";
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
import { savedText } from "@/utils/log/saved-text";
import { patchedFields } from "@/utils/log/settle-entry";
import { showToast } from "@/utils/log/toast-store";

const copy = LIBRARY_COPY;
const SORT_IDS = SORT_CHOICES.map((option) => option.id);
const STATUS_FILTERS = [...CANONICAL_STATUSES, ARCHIVED_FILTER] as const;

/** The signed-in media log: filters, the list, the entry modal and the add dialog. */
export default function LibraryApp() {
  const library = useLibrary();
  const online = useOnline();
  const { kind: openKind, openId, clear: clearOpenParam } = useOpenParam();
  const view = useSyncExternalStore(
    subscribeLibraryView,
    getLibraryViewSnapshot,
    getServerLibraryViewSnapshot,
  );
  const [openEntry, setOpenEntry] = useState<Entry | null>(null);
  const [adding, setAdding] = useState(false);
  const { filters, create, update, remove, restore, setKind, setStatus, setSearch } = library;
  const itemsRef = useRef(library.items);
  const handledOpenRef = useRef<string | null>(null);

  const closeModal = useCallback(() => setOpenEntry(null), []);
  const closeAdd = useCallback(() => setAdding(false), []);

  useEffect(() => {
    itemsRef.current = library.items;
  }, [library.items]);

  useEffect(() => {
    if (openId === null || openKind === null) return;
    if (handledOpenRef.current === openId) return;
    let cancelled = false;
    const found = itemsRef.current.find((item) => item.id === openId);
    const task =
      found !== undefined
        ? Promise.resolve(found)
        : fetchEntry(openId).then((result) => (result.ok ? result.data : null));
    task.then((entry) => {
      if (cancelled) return;
      handledOpenRef.current = openId;
      setKind(openKind);
      if (entry !== null) {
        setOpenEntry(entry);
      } else {
        showToast({
          key: "open-entry",
          text: copy.modal.notFound,
          tone: "error",
        });
      }
      clearOpenParam();
    });
    return () => {
      cancelled = true;
    };
  }, [clearOpenParam, openId, openKind, setKind]);

  const activeEntry =
    openEntry === null
      ? null
      : (library.items.find((item) => item.id === openEntry.id) ?? openEntry);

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

  const saveCell = useCallback(
    async (entry: Entry, patch: LocalPatch) => {
      const result = await update(entry, patch);
      const ok = result.ok;
      if (ok) {
        setOpenEntry((prev) => (prev?.id === result.data.id ? result.data : prev));
      }
      showToast({
        key: ok ? "cell-save" : `cell-save-failed-${entry.id}-${patchedFields(patch).join(",")}`,
        text: ok
          ? savedText(patch, entry.title)
          : copy.cells.saveFailed.replace("{title}", entry.title),
        tone: ok ? "success" : "error",
      });
    },
    [update],
  );

  const saveTotal = useCallback(
    (entry: Entry, total: number) => {
      void update(entry, { progressTotal: total });
    },
    [update],
  );

  async function deleteEntry(entry: Entry) {
    const result = await remove(entry);
    if (!result.ok) {
      showToast({
        key: "delete",
        text: failureMessage(result.failure),
        tone: "error",
      });
      return result;
    }
    setOpenEntry(null);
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
          onChange={(value) => setStatus(pick(STATUS_FILTERS, value) ?? "")}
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
        <RecentlyDeleted onRestore={restore} />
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
        onOpen={setOpenEntry}
        onRetry={library.reload}
        onSave={saveCell}
        view={view}
      />

      <EntryModal
        entry={activeEntry}
        onClose={closeModal}
        onDelete={deleteEntry}
        onTotal={saveTotal}
        onSave={saveCell}
      />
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

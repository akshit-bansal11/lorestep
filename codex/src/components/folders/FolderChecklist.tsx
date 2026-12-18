import { useState } from "react";
import Icon from "@/components/common/Icon";
import FolderNameForm from "@/components/folders/FolderNameForm";
import {
  CREATE_FOLDER,
  FOLDER_NAME_LABEL,
  FOLDERS_HEADING,
  NEW_FOLDER,
  NO_FOLDERS,
  noFolderMatch,
  SEARCH_FOLDERS,
} from "@/constants/folder-copy";
import { checklistRows } from "@/lib/folders/checklist-rows";
import type { GridStyle } from "@/types/library/components";
import type { FolderChecklistProps } from "@/types/library/game-actions";

function depthStyle(depth: number): GridStyle {
  return { "--depth": String(depth) };
}

/** The selected game's folder memberships, inline in the detail pane. */
export default function FolderChecklist({
  game,
  folders,
  memberships,
  onToggle,
  onCreate,
}: FolderChecklistProps) {
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const rows = checklistRows(folders, query);
  return (
    <fieldset className="checklist">
      <legend className="pane-heading">{FOLDERS_HEADING}</legend>
      {folders.length > 0 && (
        <label className="checklist-search">
          <span className="visually-hidden">{SEARCH_FOLDERS}</span>
          <Icon name="search" className="search-icon" />
          <input
            type="search"
            className="search-input"
            placeholder={SEARCH_FOLDERS}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      )}
      <ul className="checklist-list">
        {rows.map(({ id, label, depth }) => (
          <li key={id} style={depthStyle(depth)}>
            <label className="checklist-row">
              <input
                type="checkbox"
                checked={memberships.some((m) => m.folderId === id && m.gameId === game.id)}
                disabled={busy === id}
                onChange={async (event) => {
                  setBusy(id);
                  setError((await onToggle(id, game.id, event.target.checked)) ?? "");
                  setBusy(null);
                }}
              />
              <span className="checklist-label">{label}</span>
            </label>
          </li>
        ))}
      </ul>
      {rows.length === 0 && (
        <p role="status" className="checklist-empty">
          {folders.length === 0 ? NO_FOLDERS : noFolderMatch(query)}
        </p>
      )}
      <p role="alert" className="alert-text">
        {error}
      </p>
      {creating ? (
        <FolderNameForm
          label={FOLDER_NAME_LABEL}
          initial=""
          submitLabel={CREATE_FOLDER}
          onSubmit={(name) => onCreate(name, game.id)}
          onDone={() => setCreating(false)}
        />
      ) : (
        <button type="button" className="button" onClick={() => setCreating(true)}>
          <Icon name="plus" />
          {NEW_FOLDER}
        </button>
      )}
    </fieldset>
  );
}

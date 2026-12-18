import { useRef, useState } from "react";
import {
  checklistLegend,
  CREATE_FOLDER,
  FOLDER_NAME_LABEL,
  FOLDERS_BUTTON,
  NEW_FOLDER,
  NO_FOLDERS,
  noFolderMatch,
  SEARCH_FOLDERS,
} from "@/constants/folder-copy";
import FolderNameForm from "@/components/folders/FolderNameForm";
import { checklistRows } from "@/lib/folders/checklist-rows";
import type { GridStyle } from "@/types/library/components";
import type { FolderChecklistProps } from "@/types/library/game-actions";

const POPOVER_ID = "folder-checklist";

function depthStyle(depth: number): GridStyle {
  return { "--depth": String(depth) };
}

export default function FolderChecklist({
  game,
  folders,
  memberships,
  onToggle,
  onCreate,
}: FolderChecklistProps) {
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const rows = checklistRows(folders, query);
  return (
    <>
      <button
        type="button"
        className="game-action-button"
        popoverTarget={POPOVER_ID}
      >
        {FOLDERS_BUTTON}
      </button>
      <fieldset
        id={POPOVER_ID}
        popover="auto"
        className="checklist"
        onToggle={(event) => {
          if (event.newState === "open") searchRef.current?.focus();
        }}
      >
        <legend>{checklistLegend(game.title)}</legend>
        <label>
          {SEARCH_FOLDERS}
          <input
            type="search"
            ref={searchRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <ul>
          {rows.map(({ id, label, depth }) => (
            <li key={id} style={depthStyle(depth)}>
              <label>
                <input
                  type="checkbox"
                  checked={memberships.some((m) => m.folderId === id && m.gameId === game.id)}
                  disabled={busy === id}
                  onChange={async (event) => {
                    setBusy(id);
                    setError((await onToggle(id, game.id, event.target.checked)) ?? "");
                    setBusy(null);
                  }}
                />{" "}
                {label}
              </label>
            </li>
          ))}
        </ul>
        {rows.length === 0 && (
          <p role="status">{folders.length === 0 ? NO_FOLDERS : noFolderMatch(query)}</p>
        )}
        <p role="alert" className="game-action-error">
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
          <button type="button" className="game-action-button" onClick={() => setCreating(true)}>
            {NEW_FOLDER}
          </button>
        )}
      </fieldset>
    </>
  );
}

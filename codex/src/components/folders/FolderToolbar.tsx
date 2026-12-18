import { useRef, useState } from "react";

import {
  CREATE_FOLDER,
  DELETE_FOLDER,
  FOLDER_NAME_LABEL,
  MOVE_FOLDER,
  NEW_SUBFOLDER,
  RENAME_FOLDER,
  SAVE_NAME,
} from "@/constants/folder-copy";
import { deleteSummary } from "@/lib/folders/delete-summary";
import type { FolderToolbarProps } from "@/types/library/folder-toolbar";

import DeleteFolderDialog from "./DeleteFolderDialog";
import FolderNameForm from "./FolderNameForm";
import MoveFolderForm from "./MoveFolderForm";

type Mode = "idle" | "new" | "rename" | "move" | "delete";

export default function FolderToolbar({
  folder,
  folders,
  memberships,
  onCreate,
  onRename,
  onMove,
  onDelete,
}: FolderToolbarProps) {
  const [mode, setMode] = useState<Mode>("idle");
  const buttons = useRef<Partial<Record<Mode, HTMLButtonElement | null>>>({});

  function close() {
    const opener = buttons.current[mode];
    setMode("idle");
    opener?.focus();
  }

  const actions: { mode: Mode; label: string }[] = [
    { mode: "new", label: NEW_SUBFOLDER },
    { mode: "rename", label: RENAME_FOLDER },
    { mode: "move", label: MOVE_FOLDER },
    { mode: "delete", label: DELETE_FOLDER },
  ];

  return (
    <div className="folder-toolbar">
      <div className="folder-toolbar-actions">
        {actions.map((action) => (
          <button
            key={action.mode}
            type="button"
            className="folder-button"
            ref={(node) => {
              buttons.current[action.mode] = node;
            }}
            onClick={() => setMode(action.mode)}
          >
            {action.label}
          </button>
        ))}
      </div>
      {mode === "new" && (
        <FolderNameForm
          label={FOLDER_NAME_LABEL}
          initial=""
          submitLabel={CREATE_FOLDER}
          onSubmit={(name) => onCreate(folder.id, name)}
          onDone={close}
        />
      )}
      {mode === "rename" && (
        <FolderNameForm
          label={FOLDER_NAME_LABEL}
          initial={folder.name}
          submitLabel={SAVE_NAME}
          onSubmit={(name) => onRename(folder.id, name)}
          onDone={close}
        />
      )}
      {mode === "move" && (
        <MoveFolderForm
          folder={folder}
          folders={folders}
          onSubmit={(parentId) => onMove(folder.id, parentId)}
          onDone={close}
        />
      )}
      {mode === "delete" && (
        <DeleteFolderDialog
          folder={folder}
          {...deleteSummary(folders, memberships, folder.id)}
          onConfirm={() => onDelete(folder.id)}
          onClose={close}
        />
      )}
    </div>
  );
}

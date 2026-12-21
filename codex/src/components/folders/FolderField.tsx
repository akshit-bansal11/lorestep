import { useEffect, useRef, useState } from "react";
import FolderChecklist from "@/components/folders/FolderChecklist";
import FolderLabels from "@/components/folders/FolderLabels";
import { DONE_FOLDERS, EDIT_FOLDERS } from "@/constants/folder-copy";
import type { FolderChecklistProps } from "@/types/library/game-actions";

/** Folder labels until "Edit folders" is clicked; Done or Escape returns to them. */
export default function FolderField(props: FolderChecklistProps) {
  const [editing, setEditing] = useState(false);
  const edit = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  useEffect(() => {
    if (wasEditing.current && !editing) edit.current?.focus();
    wasEditing.current = editing;
    if (!editing) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setEditing(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editing]);
  return editing ? (
    <>
      <FolderChecklist {...props} />
      <button type="button" className="button" onClick={() => setEditing(false)}>
        {DONE_FOLDERS}
      </button>
    </>
  ) : (
    <>
      <FolderLabels game={props.game} folders={props.folders} memberships={props.memberships} />
      <button ref={edit} type="button" className="button" onClick={() => setEditing(true)}>
        {EDIT_FOLDERS}
      </button>
    </>
  );
}

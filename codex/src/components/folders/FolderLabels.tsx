import { FOLDERS_HEADING, NO_FOLDERS_LABEL } from "@/constants/folder-copy";
import { gameFolderNames } from "@/lib/folders/game-folder-names";
import type { FolderLabelsProps } from "@/types/library/game-actions";

/** Read-only folder names for the selected game. */
export default function FolderLabels({ game, folders, memberships }: FolderLabelsProps) {
  const names = gameFolderNames(game.id, folders, memberships);
  return (
    <>
      <h3 className="pane-heading">{FOLDERS_HEADING}</h3>
      {names.length === 0 ? (
        <p className="checklist-empty">{NO_FOLDERS_LABEL}</p>
      ) : (
        <ul className="folder-labels">
          {names.map(({ id, name }) => (
            <li key={id} className="folder-label">
              {name}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

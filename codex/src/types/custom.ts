/** A hand-added game as the Edit dialog shows it; `path` is for display only. */
export interface CustomFields {
  title: string;
  path: string;
  args: string;
  workDir: string;
}

/** A file the user chose in the native dialog: a single-use nonce standing for it, its path only to
 * show, and the title the dialog starts from. */
export interface PickedGame {
  nonce: string;
  displayPath: string;
  title: string;
}

/** What the Add and Edit dialogs submit. `pick` is a nonce from the file dialog; empty on an edit
 * keeps the game's file. The page never sends a path to launch. */
export interface CustomInput {
  title: string;
  pick: string;
  args: string;
  workDir: string;
}

/** The editable fields of a hand-added game; empty `args` and `workDir` mean none. */
export interface CustomFields {
  title: string;
  path: string;
  args: string;
  workDir: string;
}

/** A file the user chose in the native dialog, with the title the dialog starts from. */
export interface PickedGame {
  path: string;
  title: string;
}

import { LIBRARY_COPY } from "@/constants/log/copy";
import type { LocalPatch } from "@/types/log/library";

/** The success toast of an inline save: archiving and restoring say so, everything else is "Saved". */
export function savedText(patch: LocalPatch, title: string): string {
  let template: string = LIBRARY_COPY.editor.saved;
  if (patch.archived === true) template = LIBRARY_COPY.archived.done;
  else if (patch.archived === false) template = LIBRARY_COPY.archived.undone;
  return template.replace("{title}", title);
}

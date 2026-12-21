"use client";

import StatusCell from "@/components/log/StatusCell";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { LIBRARY_COPY, STATUS_LABELS } from "@/constants/log/copy";
import { CANONICAL_STATUSES } from "@/constants/log/statuses";
import { SELECT_NONE_VALUE } from "@/constants/ui/select";
import type { Entry } from "@/types/log/entry";
import type { LocalPatch } from "@/types/log/library";
import { isMediaKind } from "@/utils/log/media-kind";
import { pick } from "@/utils/log/pick";

interface StatusEditCellProps {
  entry: Entry;
  onSave: (entry: Entry, patch: LocalPatch) => void;
  className?: string;
}

/** The status badge itself is the control: click it and the Radix list opens under it. */
export default function StatusEditCell({ entry, onSave, className }: StatusEditCellProps) {
  const labels = isMediaKind(entry.kind) ? STATUS_LABELS[entry.kind] : null;
  const value = pick(CANONICAL_STATUSES, entry.status ?? "") ?? SELECT_NONE_VALUE;

  function handleValueChange(next: string) {
    const status = next === SELECT_NONE_VALUE ? null : pick(CANONICAL_STATUSES, next);
    if (next !== SELECT_NONE_VALUE && status === null) return;
    if (status === entry.status) return;
    onSave(entry, { status });
  }

  return (
    <Select onValueChange={handleValueChange} value={value}>
      <SelectTrigger
        aria-label={LIBRARY_COPY.cells.status.replace("{title}", entry.title)}
        bare
        className={className}
      >
        <StatusCell entry={entry} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={SELECT_NONE_VALUE}>{LIBRARY_COPY.editor.noStatus}</SelectItem>
        {CANONICAL_STATUSES.map((status) => (
          <SelectItem key={status} value={status}>
            {labels?.[status] ?? status}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

"use client";

import OptionSelect from "@/components/canon/OptionSelect";
import { LIBRARY_COPY, STATUS_LABELS } from "@/constants/log/copy";
import { STATUS_ORDER } from "@/constants/log/library";
import { ARCHIVED_FILTER } from "@/constants/log/statuses";
import type { MediaKind } from "@/types/metadata/metadata";

interface StatusSelectProps {
  kind: MediaKind;
  value: string;
  label: string;
  /** The label of the empty choice: "No status" in the editor, "All statuses" in the filter. */
  placeholder: string;
  onChange: (value: string) => void;
  className?: string;
}

/** The kind's status choices ("Watching" for a movie, "Reading" for manga), then Archived, on the shared select. */
export default function StatusSelect({
  kind,
  value,
  label,
  placeholder,
  onChange,
  className,
}: StatusSelectProps) {
  return (
    <OptionSelect
      className={className}
      label={label}
      onChange={onChange}
      options={[
        ...STATUS_ORDER.map((id) => ({ id, label: STATUS_LABELS[kind][id] ?? id })),
        { id: ARCHIVED_FILTER, label: LIBRARY_COPY.archivedFilter },
      ]}
      placeholder={placeholder}
      value={value}
    />
  );
}

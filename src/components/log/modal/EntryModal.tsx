"use client";

import ModalDialog from "@/components/log/ModalDialog";
import EntryArchiveButton from "@/components/log/modal/EntryArchiveButton";
import EntryDeleteButton from "@/components/log/modal/EntryDeleteButton";
import EntryFields from "@/components/log/modal/EntryFields";
import EntryModalHeader from "@/components/log/modal/EntryModalHeader";
import MetadataPanel from "@/components/log/modal/MetadataPanel";
import { useEntryMetadata } from "@/hooks/log/use-entry-metadata";
import type { Entry } from "@/types/log/entry";
import type { LocalPatch } from "@/types/log/library";

interface EntryModalProps {
  entry: Entry | null;
  onClose: () => void;
  onSave: (entry: Entry, patch: LocalPatch) => void;
  onDelete: (entry: Entry) => void;
  onTotal: (entry: Entry, total: number) => void;
}

/** Centred modal for one entry: cover and click-to-edit values, details, your log, confirmed delete. */
export default function EntryModal({ entry, onClose, onSave, onDelete, onTotal }: EntryModalProps) {
  const metadata = useEntryMetadata(entry);

  function handleDelete(target: Entry) {
    onDelete(target);
    onClose();
  }

  function handleArchive(target: Entry) {
    onSave(target, { archived: !target.archived });
    onClose();
  }

  return (
    <ModalDialog
      initialFocus="heading"
      onClose={onClose}
      open={entry !== null}
      title={entry?.title ?? ""}
      variant="wide"
    >
      {entry !== null && (
        <div className="flex flex-col gap-5" key={entry.id}>
          <EntryModalHeader
            entry={entry}
            metadata={metadata}
            onClose={onClose}
            onSave={onSave}
            onTotal={onTotal}
          />
          <MetadataPanel state={metadata} />
          <EntryFields entry={entry} onSave={onSave} />
          <footer className="flex gap-2 border-line border-t pt-4">
            <EntryDeleteButton entry={entry} onDelete={handleDelete} />
            <EntryArchiveButton entry={entry} onToggle={handleArchive} />
          </footer>
        </div>
      )}
    </ModalDialog>
  );
}

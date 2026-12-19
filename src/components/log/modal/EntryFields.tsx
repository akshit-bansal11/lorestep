"use client";

import OptionSelect from "@/components/canon/OptionSelect";
import DateEditCell from "@/components/log/cells/DateEditCell";
import ProgressEditCell from "@/components/log/cells/ProgressEditCell";
import RatingEditCell from "@/components/log/cells/RatingEditCell";
import StatusEditCell from "@/components/log/cells/StatusEditCell";
import NotesField from "@/components/log/modal/NotesField";
import { DEVICES } from "@/constants/canon/devices";
import { STOREFRONTS } from "@/constants/canon/storefronts";
import { LOG_LABEL_CLASS } from "@/constants/log/classes";
import { LIBRARY_COPY } from "@/constants/log/copy";
import { SHELF_OPTIONS } from "@/constants/log/library";
import { SHELVES } from "@/constants/log/statuses";
import type { Entry } from "@/types/log/entry";
import type { LocalPatch } from "@/types/log/library";
import { pick } from "@/utils/log/pick";

interface EntryFieldsProps {
  entry: Entry;
  onSave: (entry: Entry, patch: LocalPatch) => void;
}

const copy = LIBRARY_COPY;

/** Editable fields for one entry inside the detail modal, reusing the inline table cells. */
export default function EntryFields({ entry, onSave }: EntryFieldsProps) {
  function handleShelfChange(value: string) {
    const shelf = value === "" ? null : pick(SHELVES, value);
    if (value !== "" && shelf === null) return;
    if (shelf === entry.shelf) return;
    onSave(entry, { shelf });
  }

  function handleDeviceChange(value: string) {
    const device = value === "" ? null : value;
    if (device === entry.device) return;
    onSave(entry, { device });
  }

  function handleStorefrontChange(value: string) {
    const storefront = value === "" ? null : value;
    if (storefront === entry.storefront) return;
    onSave(entry, { storefront });
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className={LOG_LABEL_CLASS}>
        <span aria-hidden="true">{copy.columns.status}</span>
        <StatusEditCell entry={entry} onSave={onSave} size="md" />
      </div>

      <div className={LOG_LABEL_CLASS}>
        <span aria-hidden="true">{copy.columns.rating}</span>
        <RatingEditCell entry={entry} onSave={onSave} size="md" />
      </div>

      <div className={LOG_LABEL_CLASS}>
        <span aria-hidden="true">{copy.columns.progress}</span>
        <ProgressEditCell entry={entry} onSave={onSave} size="md" />
      </div>

      <div className={LOG_LABEL_CLASS}>
        <span aria-hidden="true">{copy.columns.started}</span>
        <DateEditCell
          entry={entry}
          field="startedAt"
          label={copy.columns.started}
          onSave={onSave}
          size="md"
        />
      </div>

      <div className={LOG_LABEL_CLASS}>
        <span aria-hidden="true">{copy.columns.completed}</span>
        <DateEditCell
          entry={entry}
          field="completedAt"
          label={copy.columns.completed}
          onSave={onSave}
          size="md"
        />
      </div>

      {entry.kind === "game" && (
        <>
          <div className={LOG_LABEL_CLASS}>
            <span aria-hidden="true">{copy.editor.shelf}</span>
            <OptionSelect
              className="w-full"
              label={copy.editor.shelf}
              onChange={handleShelfChange}
              options={SHELF_OPTIONS}
              placeholder={copy.editor.noShelf}
              value={entry.shelf ?? ""}
            />
          </div>

          <div className={LOG_LABEL_CLASS}>
            <span aria-hidden="true">{copy.editor.device}</span>
            <OptionSelect
              className="w-full"
              label={copy.editor.device}
              onChange={handleDeviceChange}
              options={DEVICES}
              placeholder={copy.editor.noDevice}
              value={entry.device ?? ""}
            />
          </div>

          <div className={LOG_LABEL_CLASS}>
            <span aria-hidden="true">{copy.editor.storefront}</span>
            <OptionSelect
              className="w-full"
              label={copy.editor.storefront}
              onChange={handleStorefrontChange}
              options={STOREFRONTS}
              placeholder={copy.editor.noStorefront}
              value={entry.storefront ?? ""}
            />
          </div>
        </>
      )}

      <div className="sm:col-span-2">
        <NotesField entry={entry} key={entry.id} onSave={onSave} />
      </div>
    </div>
  );
}

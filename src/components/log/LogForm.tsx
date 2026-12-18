"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useId } from "react";
import OptionSelect from "@/components/canon/OptionSelect";
import DuplicateNotice from "@/components/log/DuplicateNotice";
import PinPicker from "@/components/log/PinPicker";
import ProgressFields from "@/components/log/ProgressFields";
import SelectField from "@/components/log/SelectField";
import {
  LOG_CONTROL_CLASS,
  LOG_LABEL_CLASS,
  LOG_PRIMARY_CLASS,
  LOG_SECONDARY_CLASS,
} from "@/constants/log/classes";
import { STATUS_LABELS } from "@/constants/log/copy";
import { DUPLICATE_COPY } from "@/constants/log/duplicate-copy";
import { RATING_MAX, RATING_MIN } from "@/constants/log/entries";
import { LOG_FORM_COPY } from "@/constants/log/log-form-copy";
import { CANONICAL_STATUSES } from "@/constants/log/statuses";
import { useLogForm } from "@/hooks/log/use-log-form";
import type { TimelineLogTarget } from "@/types/canon/timeline";
import type { Option } from "@/types/canon/user";
import type { DuplicateMatch } from "@/types/log/duplicate";
import type { DraftErrors, DraftField, EntryDraft } from "@/types/log/library";
import { cn } from "@/utils/cn";
import { isMediaKind } from "@/utils/log/media-kind";

const copy = LOG_FORM_COPY;
const SELECT_HEIGHT = "h-11! sm:h-11! text-[13px]!";

const RATING_OPTIONS: readonly Option[] = Array.from(
  { length: RATING_MAX - RATING_MIN + 1 },
  (_, index) => {
    const value = String(RATING_MIN + index);
    return { id: value, label: value };
  },
);

interface LogFormProps {
  target: TimelineLogTarget;
  onClose: () => void;
}

/** Quick-log form for adding a timeline entry directly to the signed-in reader's library. */
export default function LogForm({ target, onClose }: LogFormProps) {
  const formId = useId();
  const router = useRouter();
  const {
    draft,
    errors,
    setField,
    touch,
    pinned,
    pin,
    status,
    message,
    duplicateStatus,
    pendingDuplicates,
    submit,
    linkDuplicate,
  } = useLogForm(target);

  if (status === "saved") {
    const savedTitle = draft.title.trim();
    return (
      <div className="flex flex-col gap-4">
        <p className="text-[14px] text-ink" role="status">
          {copy.dialog.saved.replace("{title}", savedTitle)}
        </p>
        <div className="flex flex-wrap gap-2">
          <Link className={LOG_PRIMARY_CLASS} href="/library">
            {copy.actions.openLibrary}
          </Link>
          <button className={LOG_SECONDARY_CLASS} onClick={onClose} type="button">
            {copy.actions.close}
          </button>
        </div>
      </div>
    );
  }

  const saving = status === "saving";
  const checkingDuplicates = duplicateStatus === "checking";
  const busy = saving || checkingDuplicates;
  const showDuplicateNotice = duplicateStatus === "found" || duplicateStatus === "error";
  const canLinkDuplicate = target.gameId !== null && target.gameId !== "";
  const multipleKinds = target.kindChoices.length > 1;
  const fixedKind = target.kind ?? target.kindChoices[0];
  const kindOptions: readonly Option[] = target.kindChoices.map((id) => ({
    id,
    label: copy.kindLabels[id],
  }));
  const statusLabels = isMediaKind(draft.kind) ? STATUS_LABELS[draft.kind] : STATUS_LABELS.movie;
  const statusOptions: readonly Option[] = CANONICAL_STATUSES.map((id) => ({
    id,
    label: statusLabels[id] ?? id,
  }));

  const progressDraft: EntryDraft = {
    status: draft.status,
    shelf: "",
    rating: draft.rating,
    notes: "",
    device: "",
    storefront: "",
    seasons: draft.seasons,
    episodes: draft.episodes,
    chapters: draft.chapters,
    volumes: draft.volumes,
    playMinutes: draft.playMinutes,
  };
  const progressErrors: DraftErrors = {
    seasons: errors.seasons,
    episodes: errors.episodes,
    chapters: errors.chapters,
    volumes: errors.volumes,
    playMinutes: errors.playMinutes,
  };

  function handleProgressChange(field: DraftField, value: string) {
    if (
      field === "seasons" ||
      field === "episodes" ||
      field === "chapters" ||
      field === "volumes" ||
      field === "playMinutes"
    ) {
      setField(field, value);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    await submit();
  }

  function openLibraryMatch(match: DuplicateMatch) {
    const params = new URLSearchParams({ kind: match.kind, open: match.id });
    onClose();
    router.push(`/library?${params.toString()}`);
  }

  async function handleLinkDuplicate(match: DuplicateMatch) {
    const linked = await linkDuplicate(match);
    if (linked) {
      openLibraryMatch(match);
    }
  }

  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={handleSubmit}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label className={LOG_LABEL_CLASS}>
            {copy.fields.title}
            <input
              aria-describedby={errors.title === undefined ? undefined : `${formId}-title-error`}
              aria-invalid={errors.title === undefined ? undefined : true}
              className={cn(
                LOG_CONTROL_CLASS,
                "w-full",
                errors.title !== undefined && "border-danger",
              )}
              onBlur={() => touch("title")}
              onChange={(event) => setField("title", event.target.value)}
              type="text"
              value={draft.title}
            />
          </label>
          {errors.title !== undefined && (
            <p className="text-[12px] text-danger" id={`${formId}-title-error`}>
              {errors.title}
            </p>
          )}
        </div>

        {multipleKinds ? (
          <div className="flex flex-col gap-1.5">
            <SelectField label={copy.fields.kind}>
              <OptionSelect
                className="w-full"
                label={copy.fields.kind}
                onChange={(value) => setField("kind", value)}
                options={kindOptions}
                placeholder={copy.errors.kindRequired}
                selectClassName={SELECT_HEIGHT}
                value={draft.kind}
              />
            </SelectField>
            {errors.kind !== undefined && (
              <p className="text-[12px] text-danger" id={`${formId}-kind-error`}>
                {errors.kind}
              </p>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] text-ink">{copy.fields.kind}</span>
            <p className="flex h-11 items-center text-[13px] text-ink">
              {fixedKind !== undefined ? copy.kindLabels[fixedKind] : ""}
            </p>
          </div>
        )}

        <SelectField label={copy.fields.status}>
          <OptionSelect
            className="w-full"
            label={copy.fields.status}
            onChange={(value) => setField("status", value)}
            options={statusOptions}
            placeholder={copy.fields.noStatus}
            selectClassName={SELECT_HEIGHT}
            value={draft.status}
          />
        </SelectField>

        <div className="flex flex-col gap-1.5">
          <SelectField label={copy.fields.rating}>
            <OptionSelect
              className="w-full"
              label={copy.fields.rating}
              onChange={(value) => setField("rating", value)}
              options={RATING_OPTIONS}
              placeholder={copy.fields.noRating}
              selectClassName={SELECT_HEIGHT}
              value={draft.rating}
            />
          </SelectField>
          {errors.rating !== undefined && (
            <p className="text-[12px] text-danger" id={`${formId}-rating-error`}>
              {errors.rating}
            </p>
          )}
        </div>
      </div>

      {isMediaKind(draft.kind) && (
        <ProgressFields
          draft={progressDraft}
          errors={progressErrors}
          kind={draft.kind}
          onChange={handleProgressChange}
        />
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label className={LOG_LABEL_CLASS}>
            {copy.fields.started}
            <input
              aria-describedby={
                errors.started === undefined ? undefined : `${formId}-started-error`
              }
              aria-invalid={errors.started === undefined ? undefined : true}
              className={cn(
                LOG_CONTROL_CLASS,
                "w-full",
                errors.started !== undefined && "border-danger",
              )}
              onBlur={() => touch("started")}
              onChange={(event) => setField("started", event.target.value)}
              type="date"
              value={draft.started}
            />
          </label>
          {errors.started !== undefined && (
            <p className="text-[12px] text-danger" id={`${formId}-started-error`}>
              {errors.started}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label className={LOG_LABEL_CLASS}>
            {copy.fields.completed}
            <input
              aria-describedby={
                errors.completed === undefined ? undefined : `${formId}-completed-error`
              }
              aria-invalid={errors.completed === undefined ? undefined : true}
              className={cn(
                LOG_CONTROL_CLASS,
                "w-full",
                errors.completed !== undefined && "border-danger",
              )}
              onBlur={() => touch("completed")}
              onChange={(event) => setField("completed", event.target.value)}
              type="date"
              value={draft.completed}
            />
          </label>
          {errors.completed !== undefined && (
            <p className="text-[12px] text-danger" id={`${formId}-completed-error`}>
              {errors.completed}
            </p>
          )}
        </div>
      </div>

      <PinPicker kind={draft.kind} onPin={pin} pinned={pinned} query={draft.title} />

      <div aria-live="polite" role="status">
        {checkingDuplicates && <p className="text-[13px] text-muted">{DUPLICATE_COPY.checking}</p>}
      </div>

      {showDuplicateNotice && (
        <DuplicateNotice
          error={duplicateStatus === "error"}
          matches={pendingDuplicates}
          onAddAnyway={() => submit(true)}
          onLink={canLinkDuplicate ? handleLinkDuplicate : undefined}
          onOpen={openLibraryMatch}
          title={draft.title.trim()}
        />
      )}

      <div role="alert">
        {status === "error" && message !== "" && (
          <p className="text-[13px] text-danger">{message}</p>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button className={LOG_PRIMARY_CLASS} disabled={busy} type="submit">
          {saving ? copy.actions.submitting : copy.actions.submit}
        </button>
        <button className={LOG_SECONDARY_CLASS} onClick={onClose} type="button">
          {copy.actions.cancel}
        </button>
      </div>
    </form>
  );
}

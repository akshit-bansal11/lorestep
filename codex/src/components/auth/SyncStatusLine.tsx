import Icon from "@/components/common/Icon";
import { SYNC_COPY } from "@/constants/sync-copy";
import { useSyncStatus } from "@/hooks/sync/use-sync-status";
import { clockTime } from "@/lib/sync/clock-time";
import { syncText } from "@/lib/sync/sync-text";

/** Sync state beside the account: an icon and words, never colour alone. */
export default function SyncStatusLine() {
  const status = useSyncStatus();
  if (status === null) return null;
  const detail = status.state === "idle" || status.state === "syncing" ? null : status.message;
  return (
    <p className="sync-line" role="status" data-state={status.state}>
      <Icon name={SYNC_COPY[status.state].icon} />
      <span>{syncText(status, clockTime)}</span>
      {detail && <span className="sync-line-detail">{detail}</span>}
    </p>
  );
}

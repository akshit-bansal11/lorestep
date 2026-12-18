import { AUTH_COPY } from "@/constants/auth-copy";
import type { AccountItemProps } from "@/types/auth/components";
import SyncStatusLine from "./SyncStatusLine";

export default function AccountItem({ email, offline, onSignOut }: AccountItemProps) {
  return (
    <section className="nav-account" aria-label={AUTH_COPY.account}>
      <div className="nav-account-row">
        <span className="nav-account-email selectable" title={email}>
          {email || AUTH_COPY.signedIn}
        </span>
        {offline && (
          <span className="offline-badge" title={AUTH_COPY.offlineHint}>
            {AUTH_COPY.offline}
          </span>
        )}
      </div>
      <SyncStatusLine />
      <button type="button" className="button" onClick={onSignOut}>
        {AUTH_COPY.signOut}
      </button>
    </section>
  );
}

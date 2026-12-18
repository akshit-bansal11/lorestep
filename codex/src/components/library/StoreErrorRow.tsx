import Icon from "@/components/common/Icon";
import { PLATFORM_LABELS, RETRY_LABEL } from "@/constants/labels";
import type { StoreErrorRowProps } from "@/types/library/components";

export default function StoreErrorRow({ platform, error, onRetry }: StoreErrorRowProps) {
  return (
    <li className="store-error">
      <div role="alert" className="store-error-text">
        <Icon name="alert" className="store-error-icon" />
        <span>{`Couldn't read ${PLATFORM_LABELS[platform]}`}</span>
        <span className="store-error-detail">{error}</span>
      </div>
      <button type="button" className="store-error-retry" onClick={onRetry}>
        {RETRY_LABEL}
      </button>
    </li>
  );
}

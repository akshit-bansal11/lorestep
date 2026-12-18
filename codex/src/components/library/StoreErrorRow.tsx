import { PLATFORM_LABELS, RETRY_LABEL } from "@/constants/labels";
import type { StoreErrorRowProps } from "@/types/library/components";

export default function StoreErrorRow({ platform, error, onRetry }: StoreErrorRowProps) {
  return (
    <li className="store-error">
      <div role="alert" className="store-error-text">
        <svg
          className="store-error-icon"
          viewBox="0 0 16 16"
          width="16"
          height="16"
          aria-hidden="true"
          focusable="false"
        >
          <path
            d="M8 1.5 15 14H1L8 1.5Zm-.75 5v4h1.5v-4h-1.5Zm0 5v1.5h1.5v-1.5h-1.5Z"
            fill="currentColor"
          />
        </svg>
        <span>{`Couldn't read ${PLATFORM_LABELS[platform]}`}</span>
        <span className="store-error-detail">{error}</span>
      </div>
      <button type="button" className="store-error-retry" onClick={onRetry}>
        {RETRY_LABEL}
      </button>
    </li>
  );
}

import Icon from "@/components/common/Icon";
import { searchPlaceholder } from "@/constants/library-copy";
import type { SearchBoxProps } from "@/types/library/components";

export default function SearchBox({
  value,
  count,
  inputRef,
  onChange,
  onArrowDown,
}: SearchBoxProps) {
  return (
    <label className="search-box">
      <span className="visually-hidden">Search games</span>
      <Icon name="search" className="search-icon" />
      <input
        ref={inputRef}
        type="search"
        className="search-input"
        value={value}
        placeholder={searchPlaceholder(count)}
        aria-keyshortcuts="Control+F"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            onArrowDown();
          } else if (event.key === "Escape") {
            event.preventDefault();
            onChange("");
          }
        }}
      />
    </label>
  );
}

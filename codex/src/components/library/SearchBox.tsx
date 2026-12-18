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
      <input
        ref={inputRef}
        type="search"
        className="search-input"
        value={value}
        placeholder={`Search ${count} games…`}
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

import { CONTROL_CLASS, NUM_CLASS } from "@/constants/canon/ui";
import { cn } from "@/utils/cn";

export interface ChipOption {
  id: string;
  label: string;
  count: number;
}

interface ScreenChipsProps {
  chips: readonly ChipOption[];
  value: string;
  onChange: (id: string) => void;
  /** The grouping switch; a chip with nothing to group by has no label and shows none. */
  groupLabel?: string;
  grouped: boolean;
  onGroupedChange: (grouped: boolean) => void;
}

/** Native radios, so arrow keys, focus and the radio-group role come from the browser. */
export default function ScreenChips({
  chips,
  value,
  onChange,
  groupLabel,
  grouped,
  onGroupedChange,
}: ScreenChipsProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
      <fieldset className="m-0 flex min-w-0 flex-wrap gap-2 border-0 p-0">
        <legend className="sr-only">View</legend>
        {chips.map((chip) => (
          <label className="relative" key={chip.id}>
            <input
              checked={chip.id === value}
              className="peer sr-only"
              name="screen-view"
              onChange={() => onChange(chip.id)}
              type="radio"
              value={chip.id}
            />
            <span
              className={cn(
                CONTROL_CLASS,
                "inline-flex cursor-pointer items-center gap-2 px-3 peer-checked:border-accent peer-checked:text-accent peer-focus-visible:outline-2 peer-focus-visible:outline-accent",
              )}
            >
              {chip.label}
              <span className={cn(NUM_CLASS, "text-faint")}>{chip.count}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {groupLabel === undefined ? null : (
        <label className="flex cursor-pointer items-center gap-2 text-[14px] text-muted">
          <input
            checked={grouped}
            onChange={(event) => onGroupedChange(event.target.checked)}
            type="checkbox"
          />
          {groupLabel}
        </label>
      )}
    </div>
  );
}

"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SELECT_NONE_VALUE } from "@/constants/ui/select";
import type { Option } from "@/types/canon/user";
import { cn } from "@/utils/cn";

interface OptionSelectProps {
  value: string;
  label: string;
  placeholder: string;
  options: readonly Option[];
  onChange: (value: string) => void;
  className?: string;
  /** Extra classes for the trigger, such as a taller touch height. */
  selectClassName?: string;
}

export default function OptionSelect({
  value,
  label,
  placeholder,
  options,
  onChange,
  className,
  selectClassName,
}: OptionSelectProps) {
  return (
    <span className={cn("inline-flex", className)}>
      <Select
        onValueChange={(next) => onChange(next === SELECT_NONE_VALUE ? "" : next)}
        value={value === "" ? SELECT_NONE_VALUE : value}
      >
        <SelectTrigger aria-label={label} className={selectClassName}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={SELECT_NONE_VALUE}>{placeholder}</SelectItem>
          {options.map((option) => (
            <SelectItem key={option.id} value={option.id}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </span>
  );
}

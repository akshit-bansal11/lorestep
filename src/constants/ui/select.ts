export const SELECT_NONE_VALUE = "__none__";

export const SELECT_TRIGGER_CLASS =
  "inline-flex w-full items-center justify-between gap-2 rounded-control border border-line bg-surface px-3 font-sans text-[14px] font-medium text-ink transition-[color,border-color,background-color] duration-[160ms] hover:bg-raise focus-visible:border-accent disabled:pointer-events-none disabled:opacity-40 motion-reduce:transition-none data-[placeholder]:text-muted";

export const SELECT_SIZE_CLASS = {
  md: "h-11",
  sm: "h-8",
};

export const SELECT_CONTENT_CLASS =
  "z-50 max-h-72 min-w-[var(--radix-select-trigger-width)] overflow-y-auto rounded-control border border-line bg-raise p-1 shadow-[var(--tone-cast)] transition-opacity duration-(--dur-1) ease-out data-[state=open]:animate-[fade_var(--dur-1)_var(--ease-out)] data-[state=closed]:opacity-0 motion-reduce:animate-none motion-reduce:transition-none";

export const SELECT_ITEM_CLASS =
  "relative flex h-9 cursor-default select-none items-center rounded-[6px] pr-8 pl-3 font-sans text-[14px] font-medium text-ink outline-none data-[highlighted]:bg-accent-soft data-[disabled]:opacity-50";

/** A trigger with no box or chevron: the value itself (a badge, a number) is what gets clicked. */
export const SELECT_BARE_TRIGGER_CLASS =
  "inline-flex min-h-8 items-center rounded-full transition-opacity duration-[160ms] hover:opacity-80 disabled:pointer-events-none disabled:opacity-40 motion-reduce:transition-none";

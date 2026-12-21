"use client";

import * as SelectPrimitive from "@radix-ui/react-select";
import {
  type ComponentProps,
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  SELECT_BARE_TRIGGER_CLASS,
  SELECT_CONTENT_CLASS,
  SELECT_ITEM_CLASS,
  SELECT_SIZE_CLASS,
  SELECT_TRIGGER_CLASS,
} from "@/constants/ui/select";
import { cn } from "@/utils/cn";

interface SelectContextValue {
  setTrigger: (node: HTMLButtonElement | null) => void;
  container: HTMLDialogElement | null;
}

const SelectContext = createContext<SelectContextValue | null>(null);

interface SelectTriggerProps extends ComponentProps<typeof SelectPrimitive.Trigger> {
  size?: "md" | "sm";
  /** No box, no chevron: the children are the whole control. */
  bare?: boolean;
}

export function Select({ onOpenChange, ...props }: ComponentProps<typeof SelectPrimitive.Root>) {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const [container, setContainer] = useState<HTMLDialogElement | null>(null);

  const setTrigger = useCallback((node: HTMLButtonElement | null) => {
    triggerRef.current = node;
  }, []);

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (open) {
        setContainer(triggerRef.current?.closest("dialog") ?? null);
      }
      onOpenChange?.(open);
    },
    [onOpenChange],
  );

  const value = useMemo(() => ({ setTrigger, container }), [setTrigger, container]);

  return (
    <SelectContext value={value}>
      <SelectPrimitive.Root onOpenChange={handleOpenChange} {...props} />
    </SelectContext>
  );
}

export function SelectTrigger({
  size = "md",
  bare = false,
  className,
  children,
  ref,
  ...props
}: SelectTriggerProps) {
  const ctx = useContext(SelectContext);
  const setTrigger = ctx?.setTrigger;

  const handleRef = useCallback(
    (node: HTMLButtonElement | null) => {
      setTrigger?.(node);
      if (typeof ref === "function") {
        const cleanup = ref(node);
        if (typeof cleanup === "function") {
          return () => {
            setTrigger?.(null);
            cleanup();
          };
        }
      } else if (ref) {
        ref.current = node;
      }
      return undefined;
    },
    [ref, setTrigger],
  );

  return (
    <SelectPrimitive.Trigger
      className={cn(
        bare ? SELECT_BARE_TRIGGER_CLASS : [SELECT_TRIGGER_CLASS, SELECT_SIZE_CLASS[size]],
        className,
      )}
      ref={handleRef}
      {...props}
    >
      {children}
      {bare ? null : (
        <SelectPrimitive.Icon asChild>
          <svg
            aria-hidden="true"
            className="size-4 shrink-0 text-muted"
            fill="none"
            focusable="false"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </SelectPrimitive.Icon>
      )}
    </SelectPrimitive.Trigger>
  );
}

export function SelectValue(props: ComponentProps<typeof SelectPrimitive.Value>) {
  return <SelectPrimitive.Value {...props} />;
}

export function SelectContent({
  className,
  children,
  position = "popper",
  sideOffset = 4,
  ...props
}: ComponentProps<typeof SelectPrimitive.Content>) {
  const ctx = useContext(SelectContext);

  return (
    <SelectPrimitive.Portal container={ctx?.container ?? undefined}>
      <SelectPrimitive.Content
        className={cn(SELECT_CONTENT_CLASS, className)}
        position={position}
        sideOffset={sideOffset}
        {...props}
      >
        <SelectPrimitive.Viewport>{children}</SelectPrimitive.Viewport>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
}

export function SelectItem({
  className,
  children,
  ...props
}: ComponentProps<typeof SelectPrimitive.Item>) {
  return (
    <SelectPrimitive.Item className={cn(SELECT_ITEM_CLASS, className)} {...props}>
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
      <span className="pointer-events-none absolute right-2 flex size-4 items-center justify-center">
        <SelectPrimitive.ItemIndicator>
          <svg
            aria-hidden="true"
            className="size-3.5"
            fill="none"
            focusable="false"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2.4"
            viewBox="0 0 24 24"
          >
            <path d="M5 13l4 4L19 7" />
          </svg>
        </SelectPrimitive.ItemIndicator>
      </span>
    </SelectPrimitive.Item>
  );
}

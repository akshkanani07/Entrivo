"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";
import { ChevronDown } from "lucide-react";

export interface DropdownItem {
  id: string;
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  danger?: boolean;
}

export interface DropdownProps {
  label: string;
  trigger: ReactNode;
  items: DropdownItem[];
  variant?: "secondary" | "primary" | "ghost";
  triggerClassName?: string;
  showChevron?: boolean;
  align?: "left" | "right";
  className?: string;
}

const triggerVariants = {
  secondary:
    "border border-button-hairline bg-surface-secondary/65 text-text hover:bg-surface-hover",
  primary:
    "border-0 bg-brand-gradient text-brand-on shadow-brand-glow-sm hover:shadow-brand-glow motion-safe:hover:-translate-y-px",
  ghost:
    "border-0 bg-transparent text-text-muted hover:bg-surface-hover hover:text-text",
};

export function Dropdown({
  label,
  trigger,
  items,
  variant = "secondary",
  triggerClassName,
  showChevron = true,
  align = "right",
  className,
}: DropdownProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (!open) return;
    itemRefs.current.find((item) => item && !item.disabled)?.focus();
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, [open]);

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const enabledIndexes = items.reduce<number[]>((indexes, item, index) => {
      if (!item.disabled) indexes.push(index);
      return indexes;
    }, []);
    const currentIndex = enabledIndexes.findIndex(
      (index) => itemRefs.current[index] === document.activeElement
    );
    let targetIndex = currentIndex;

    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }
    if (event.key === "Tab") {
      setOpen(false);
      return;
    }
    if (event.key === "Home") targetIndex = 0;
    else if (event.key === "End") targetIndex = enabledIndexes.length - 1;
    else if (event.key === "ArrowDown") {
      targetIndex = (currentIndex + 1 + enabledIndexes.length) % enabledIndexes.length;
    } else if (event.key === "ArrowUp") {
      targetIndex = (currentIndex - 1 + enabledIndexes.length) % enabledIndexes.length;
    } else return;

    if (enabledIndexes.length === 0) return;
    event.preventDefault();
    itemRefs.current[enabledIndexes[targetIndex]]?.focus();
  };

  return (
    <div ref={rootRef} className={cn("relative inline-block", className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
          }
        }}
        className={cn(
          "inline-flex items-center gap-2 px-3 font-medium motion-safe:transition-all duration-180 ease-premium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:shadow-focus-glow",
          triggerClassName,
          triggerVariants[variant],
          "h-control rounded-control text-sm"
        )}
      >
        {trigger}
        {showChevron && <ChevronDown aria-hidden="true" className="h-4 w-4" />}
      </button>
      {open && (
        <div
          role="menu"
          aria-label={label}
          onKeyDown={handleMenuKeyDown}
          className={cn(
            "glass-surface absolute z-50 mt-2 min-w-48 rounded-panel p-1.5 shadow-lg",
            align === "right" ? "right-0" : "left-0"
          )}
        >
          {items.map((item, index) => (
            <button
              key={item.id}
              ref={(element) => {
                itemRefs.current[index] = element;
              }}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                item.onSelect();
                setOpen(false);
                triggerRef.current?.focus();
              }}
              className={cn(
                "flex min-h-control w-full items-center rounded-control px-3 text-left text-sm",
                "motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
                item.danger
                  ? "text-danger-fg hover:bg-danger-subtle"
                  : "text-text hover:bg-surface-hover",
                "disabled:cursor-not-allowed disabled:opacity-50"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

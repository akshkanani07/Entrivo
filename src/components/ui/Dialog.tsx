"use client";

import {
  useEffect,
  useId,
  useRef,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { IconButton } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  role?: "dialog" | "alertdialog";
  closeLabel?: string;
  closeDisabled?: boolean;
  initialFocusRef?: RefObject<HTMLElement | null>;
  closeOnEscape?: boolean;
  closeOnOverlay?: boolean;
  className?: string;
}

const focusableSelector = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  role = "dialog",
  closeLabel,
  closeDisabled = false,
  initialFocusRef,
  closeOnEscape = true,
  closeOnOverlay = true,
  className,
}: DialogProps) {
  const dialogRef = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);
  const instanceId = useId();
  onCloseRef.current = onClose;
  const titleId = `${instanceId}-title`;
  const descriptionId = `${instanceId}-description`;

  useEffect(() => {
    if (!open) return;

    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusableElements = () =>
      Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(focusableSelector) ?? []
      ).filter((element) => element.getClientRects().length > 0);

    const firstFocusable = focusableElements()[0];
    (initialFocusRef?.current ?? firstFocusable ?? dialogRef.current)?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && closeOnEscape) {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = focusableElements();
      if (focusable.length === 0) {
        event.preventDefault();
        dialogRef.current?.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (
        event.shiftKey &&
        (document.activeElement === first ||
          !dialogRef.current?.contains(document.activeElement))
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last ||
          !dialogRef.current?.contains(document.activeElement))
      ) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [closeOnEscape, initialFocusRef, open]);

  if (!open) return null;

  const handleOverlayClick = (event: MouseEvent<HTMLDivElement>) => {
    if (closeOnOverlay && event.target === event.currentTarget) onClose();
  };

  return (
    <div
      className="fixed inset-0 z-80 flex items-center justify-center overflow-y-auto bg-background/80 p-3 sm:p-4"
      onMouseDown={handleOverlayClick}
    >
      <section
        ref={dialogRef}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={cn(
          "relative my-auto max-h-[calc(100dvh-1.5rem)] w-full max-w-lg overflow-y-auto",
          "rounded-2xl border border-strong bg-surface p-5 shadow-lg sm:p-6",
          "focus:outline-none",
          className
        )}
      >
        <header className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold leading-7 text-text">
              {title}
            </h2>
            {description && (
              <p
                id={descriptionId}
                className="mt-1 text-sm leading-6 text-text-muted"
              >
                {description}
              </p>
            )}
          </div>
          {closeLabel && (
            <IconButton
              label={closeLabel}
              variant="ghost"
              onClick={onClose}
              disabled={closeDisabled}
              className="-mr-2 -mt-2"
            >
              <X aria-hidden="true" className="h-5 w-5" />
            </IconButton>
          )}
        </header>
        <div className="mt-5">{children}</div>
      </section>
    </div>
  );
}

export interface DrawerProps
  extends Omit<DialogProps, "className" | "role"> {
  side?: "left" | "right" | "bottom";
  className?: string;
}

export function Drawer({
  side = "right",
  className,
  ...props
}: DrawerProps) {
  const placementClasses = {
    left: "fixed inset-y-0 left-0 my-0 h-dvh max-h-dvh max-w-md rounded-l-none rounded-r-2xl",
    right:
      "fixed inset-y-0 right-0 my-0 h-dvh max-h-dvh max-w-md rounded-l-2xl rounded-r-none",
    bottom:
      "fixed inset-x-0 bottom-0 my-0 max-h-[85dvh] max-w-none rounded-b-none rounded-t-2xl",
  }[side];

  return (
    <Dialog
      {...props}
      className={cn("!p-5 sm:!p-6", placementClasses, className)}
    />
  );
}

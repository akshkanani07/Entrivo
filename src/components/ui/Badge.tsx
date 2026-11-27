import { forwardRef, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type BadgeTone =
  | "neutral"
  | "success"
  | "warning"
  | "danger"
  | "info";

const toneClasses: Record<BadgeTone, string> = {
  neutral: "bg-surface-secondary/75 text-text-muted",
  success: "bg-success-subtle text-success-fg",
  warning: "bg-warning-subtle text-warning-fg",
  danger: "bg-danger-subtle text-danger-fg",
  info: "bg-info-subtle text-info-fg",
};

const dotClasses: Record<BadgeTone, string> = {
  neutral: "bg-text-muted",
  success: "bg-success-fg",
  warning: "bg-warning-fg",
  danger: "bg-danger-fg",
  info: "bg-info-fg",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  dot?: boolean;
  children: ReactNode;
}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(function Badge(
  { tone = "neutral", dot = false, className, children, ...props },
  ref
) {
  return (
    <span
      {...props}
      ref={ref}
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-pill px-2.5 py-1 text-xs font-medium leading-4",
        toneClasses[tone],
        className
      )}
    >
      {dot && (
        <span
          aria-hidden="true"
          className={cn("h-1.5 w-1.5 shrink-0 rounded-pill", dotClasses[tone])}
        />
      )}
      {children}
    </span>
  );
});

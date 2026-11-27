import { forwardRef, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type BadgeTone =
  | "neutral"
  | "success"
  | "warning"
  | "danger"
  | "info";

const toneClasses: Record<BadgeTone, string> = {
  neutral: "border-strong bg-surface-secondary text-text",
  success: "border-success-fg/30 bg-success-subtle text-success-fg",
  warning: "border-warning-fg/30 bg-warning-subtle text-warning-fg",
  danger: "border-danger-fg/30 bg-danger-subtle text-danger-fg",
  info: "border-info-fg/30 bg-info-subtle text-info-fg",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  children: ReactNode;
}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(function Badge(
  { tone = "neutral", className, children, ...props },
  ref
) {
  return (
    <span
      {...props}
      ref={ref}
      className={cn(
        "inline-flex max-w-full items-center rounded-pill border px-2.5 py-1 text-xs font-semibold leading-5",
        toneClasses[tone],
        className
      )}
    >
      {children}
    </span>
  );
});

import { forwardRef, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type CardVariant =
  | "surface"
  | "bordered"
  | "interactive"
  | "elevated";

const variantClasses: Record<CardVariant, string> = {
  surface: "bg-surface",
  bordered: "border border-surface-border bg-surface",
  interactive:
    "border border-surface-border bg-surface motion-safe:transition-colors hover:border-strong hover:bg-surface-hover focus-within:ring-2 focus-within:ring-focus-ring",
  elevated: "border border-surface-border bg-surface shadow-md",
};

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  children?: ReactNode;
}

export const Card = forwardRef<HTMLDivElement, CardProps>(function Card(
  { variant = "bordered", className, children, ...props },
  ref
) {
  return (
    <div
      {...props}
      ref={ref}
      className={cn("rounded-xl", variantClasses[variant], className)}
    >
      {children}
    </div>
  );
});

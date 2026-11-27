import { forwardRef, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type CardVariant =
  | "surface"
  | "bordered"
  | "interactive"
  | "elevated";

const variantClasses: Record<CardVariant, string> = {
  surface: "ui-card-surface",
  bordered: "ui-card-bordered",
  interactive: "ui-card-interactive focus-within:ring-2 focus-within:ring-focus-ring",
  elevated: "ui-card-elevated",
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
      className={cn("ui-card", variantClasses[variant], className)}
    >
      {children}
    </div>
  );
});

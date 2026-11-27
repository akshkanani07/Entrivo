"use client";

import {
  forwardRef,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg" | "touch";

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "border-0 bg-brand-gradient text-brand-on shadow-brand-glow-sm hover:shadow-brand-glow motion-safe:hover:-translate-y-px",
  secondary:
    "border border-button-hairline bg-surface-secondary/65 text-text shadow-sm hover:bg-surface-hover",
  ghost:
    "border-0 bg-transparent text-text hover:bg-surface-hover",
  danger:
    "border-0 bg-danger-subtle text-danger-fg hover:brightness-95",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 min-h-8 gap-1.5 px-3",
  md: "h-10 min-h-10 gap-2 px-4",
  lg: "h-12 min-h-12 gap-2 px-5",
  touch: "h-14 min-h-14 gap-2 px-5",
};

const iconSizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 w-8",
  md: "h-10 w-10",
  lg: "h-12 w-12",
  touch: "h-14 w-14",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  iconOnly?: boolean;
  children: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = "primary",
      size = "md",
      loading = false,
      iconOnly = false,
      disabled,
      className,
      type = "button",
      children,
      ...props
    },
    ref
  ) {
    return (
      <button
        {...props}
        ref={ref}
        type={type}
        disabled={disabled || loading}
        aria-busy={loading || props["aria-busy"]}
        className={cn(
          "inline-flex items-center justify-center rounded-control text-sm font-semibold",
          "motion-safe:transition-all duration-180 ease-premium focus-visible:outline-none focus-visible:ring-2",
          "focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:shadow-focus-glow",
          "disabled:pointer-events-none disabled:opacity-50",
          className,
          variantClasses[variant],
          iconOnly ? iconSizeClasses[size] : sizeClasses[size],
          "text-sm rounded-control"
        )}
      >
        {loading && (
          <LoaderCircle aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin" />
        )}
        {children}
      </button>
    );
  }
);

export interface IconButtonProps
  extends Omit<ButtonProps, "children" | "size" | "iconOnly"> {
  label: string;
  size?: ButtonSize;
  children: ReactNode;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  function IconButton({ label, size = "md", className, ...props }, ref) {
    return (
      <Button
        {...props}
        ref={ref}
        size={size}
        aria-label={label}
        iconOnly
        className={cn("shrink-0 px-0 py-0", className)}
      />
    );
  }
);

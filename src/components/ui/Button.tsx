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
    "border-transparent bg-brand text-brand-on hover:bg-brand-700",
  secondary:
    "border-strong bg-surface text-text hover:bg-surface-secondary",
  ghost:
    "border-transparent bg-transparent text-text hover:bg-surface-hover",
  danger:
    "border-danger-fg bg-danger-subtle text-danger-fg",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-9 gap-1.5 px-3 text-xs",
  md: "min-h-11 gap-2 px-4 text-sm",
  lg: "min-h-12 gap-2 px-5 text-base",
  touch: "min-h-12 gap-2 px-5 text-base",
};

const iconSizeClasses: Record<ButtonSize, string> = {
  sm: "h-9 w-9",
  md: "h-11 w-11",
  lg: "h-12 w-12",
  touch: "h-12 w-12",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  children: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = "primary",
      size = "md",
      loading = false,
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
          "inline-flex items-center justify-center rounded-control border font-semibold",
          "motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2",
          "focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          "disabled:pointer-events-none disabled:opacity-50",
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
      >
        {loading && (
          <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin motion-reduce:animate-none" />
        )}
        {children}
      </button>
    );
  }
);

export interface IconButtonProps
  extends Omit<ButtonProps, "children" | "size"> {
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
        className={cn("shrink-0 p-0", iconSizeClasses[size], className)}
      />
    );
  }
);

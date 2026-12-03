import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps extends HTMLAttributes<HTMLDivElement> {
  title: string;
  description: string;
  icon?: ReactNode;
  actions?: ReactNode;
}

export function EmptyState({
  title,
  description,
  icon,
  actions,
  className,
  ...props
}: EmptyStateProps) {
  return (
    <div
      {...props}
      className={cn(
        "flex flex-col items-center justify-center gap-3 px-5 py-12 text-center",
        className
      )}
    >
      {icon && (
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
          {icon}
        </div>
      )}
      <div className="max-w-prose">
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
      </div>
      {actions && <div className="flex flex-wrap justify-center gap-2">{actions}</div>}
    </div>
  );
}

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  label?: string;
}

export function Skeleton({ label, className, ...props }: SkeletonProps) {
  return (
    <div
      {...props}
      role={label ? "status" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn(
        "skeleton-shimmer rounded-md motion-safe:animate-shimmer",
        className
      )}
    />
  );
}

export interface FilterBarProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  label?: string;
  role?: "group" | "search";
}

export function FilterBar({
  children,
  label,
  role = "group",
  className,
  ...props
}: FilterBarProps) {
  return (
    <div
      {...props}
      role={role}
      aria-label={label}
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-border bg-card p-3 shadow-sm sm:flex-row sm:flex-wrap sm:items-end sm:p-4",
        className
      )}
    >
      {children}
    </div>
  );
}

export const Toolbar = FilterBar;

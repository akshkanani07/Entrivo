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
      {icon && <div className="text-text-muted">{icon}</div>}
      <div className="max-w-prose">
        <h2 className="text-base font-semibold text-text">{title}</h2>
        <p className="mt-1 text-sm leading-6 text-text-muted">{description}</p>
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
        "rounded-control bg-surface-secondary motion-safe:animate-pulse",
        className
      )}
    />
  );
}

export interface FilterBarProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  label?: string;
}

export function FilterBar({
  children,
  label,
  className,
  ...props
}: FilterBarProps) {
  return (
    <div
      {...props}
      role={label ? "search" : undefined}
      aria-label={label}
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-surface-border bg-surface p-3 sm:flex-row sm:flex-wrap sm:items-end sm:p-4",
        className
      )}
    >
      {children}
    </div>
  );
}

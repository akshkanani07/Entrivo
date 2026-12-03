import Link from "next/link";
import type { HTMLAttributes, ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PageBreadcrumb {
  label: string;
  href?: string;
}

export interface PageHeaderProps extends HTMLAttributes<HTMLElement> {
  title: string;
  description?: string;
  breadcrumbs?: PageBreadcrumb[];
  breadcrumbLabel?: string;
  actions?: ReactNode;
}

export function PageHeader({
  title,
  description,
  breadcrumbs = [],
  breadcrumbLabel,
  actions,
  className,
  ...props
}: PageHeaderProps) {
  return (
    <header {...props} className={cn("space-y-3", className)}>
      {breadcrumbs.length > 0 && (
        <nav
          aria-label={
            breadcrumbLabel ?? breadcrumbs[breadcrumbs.length - 1]?.label ?? title
          }
          className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground"
        >
          {breadcrumbs.map((item, index) => (
            <span key={`${item.label}-${index}`} className="inline-flex items-center gap-1">
              {index > 0 && <ChevronRight aria-hidden="true" className="h-3 w-3 text-muted-foreground" />}
              {item.href ? (
                <Link href={item.href} className="rounded-md hover:text-link focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {item.label}
                </Link>
              ) : (
                <span aria-current="page" className="text-foreground">{item.label}</span>
              )}
            </span>
          ))}
        </nav>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{title}</h1>
          {description && <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

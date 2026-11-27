import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import {
  PageHeader,
  type PageBreadcrumb,
} from "@/components/ui/PageHeader";

export interface PageShellProps {
  title: string;
  description?: string;
  breadcrumbs?: PageBreadcrumb[];
  breadcrumbLabel?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function PageShell({
  title,
  description,
  breadcrumbs,
  breadcrumbLabel,
  actions,
  children,
  className,
}: PageShellProps) {
  return (
    <div className={cn("space-y-6", className)}>
      <PageHeader
        title={title}
        description={description}
        breadcrumbs={breadcrumbs}
        breadcrumbLabel={breadcrumbLabel}
        actions={actions}
      />
      {children}
    </div>
  );
}

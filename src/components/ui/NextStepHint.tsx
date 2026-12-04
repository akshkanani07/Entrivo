import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function NextStepHint({
  title = "Next step",
  children,
  href,
  actionLabel,
}: {
  title?: string;
  children: ReactNode;
  href?: string;
  actionLabel?: string;
}) {
  return (
    <aside className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        <div className="mt-1 text-sm text-muted-foreground">{children}</div>
      </div>
      {href && actionLabel && (
        <Button asChild className="min-h-11 shrink-0">
          <Link href={href}>
            {actionLabel}
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </Button>
      )}
    </aside>
  );
}

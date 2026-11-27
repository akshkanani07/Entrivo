import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";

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
    <aside className="glass-surface flex flex-col gap-3 rounded-card p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-text">{title}</p>
        <div className="mt-1 text-sm text-text-muted">{children}</div>
      </div>
      {href && actionLabel && (
        <Link
          href={href}
          className="inline-flex h-control shrink-0 items-center justify-center gap-2 rounded-control bg-brand-gradient px-4 text-sm font-semibold text-brand-on shadow-brand-glow-sm motion-safe:transition-all hover:shadow-brand-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:shadow-focus-glow"
        >
          {actionLabel}
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      )}
    </aside>
  );
}

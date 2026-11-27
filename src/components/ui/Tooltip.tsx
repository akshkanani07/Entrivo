import { cloneElement, useId, type ReactElement } from "react";
import { cn } from "@/lib/utils";

export interface TooltipProps {
  content: string;
  children: ReactElement<{
    "aria-describedby"?: string;
    className?: string;
  }>;
  className?: string;
}

export function Tooltip({
  content,
  children,
  className,
}: TooltipProps) {
  const tooltipId = useId();
  const describedBy = [
    children.props["aria-describedby"],
    tooltipId,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <span className={cn("group relative inline-flex", className)}>
      {cloneElement(children, {
        "aria-describedby": describedBy,
      })}
      <span
        id={tooltipId}
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 w-max max-w-64 -translate-x-1/2 rounded-control border border-strong bg-surface px-3 py-2 text-xs leading-5 text-text opacity-0 shadow-md motion-safe:transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {content}
      </span>
    </span>
  );
}

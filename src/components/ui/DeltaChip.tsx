import type { HTMLAttributes } from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/utils";

export type DeltaDirection = "up" | "down" | "flat";

export interface DeltaChipProps extends HTMLAttributes<HTMLSpanElement> {
  value: string;
  description: string;
  direction: DeltaDirection;
  invert?: boolean;
  toneOverride?: "success" | "warning" | "danger" | "neutral";
}

export function DeltaChip({
  value,
  description,
  direction,
  invert = false,
  toneOverride,
  className,
  ...props
}: DeltaChipProps) {
  const positive =
    direction === "flat" ? undefined : (direction === "up") !== invert;
  const tone =
    toneOverride ?? (positive === undefined ? "neutral" : positive ? "success" : "danger");
  const Icon =
    direction === "up"
      ? ArrowUpRight
      : direction === "down"
        ? ArrowDownRight
        : Minus;

  return (
    <Badge
      {...props}
      role="img"
      aria-label={description}
      tone={tone}
      className={cn("tabular-nums", className)}
    >
      <Icon aria-hidden="true" className="h-3.5 w-3.5" />
      {value}
    </Badge>
  );
}

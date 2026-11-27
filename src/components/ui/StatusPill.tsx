import type { ReactNode } from "react";
import { Badge, type BadgeTone } from "@/components/ui/Badge";

export type StatusTone = BadgeTone;

export function StatusPill({
  children,
  tone = "neutral",
  dot = false,
}: {
  children: ReactNode;
  tone?: StatusTone;
  dot?: boolean;
}) {
  return <Badge tone={tone} dot={dot}>{children}</Badge>;
}

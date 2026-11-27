import type { ReactNode } from "react";
import { Badge, type BadgeTone } from "@/components/ui/Badge";

export type StatusTone = BadgeTone;

export function StatusPill({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: StatusTone;
}) {
  return <Badge tone={tone}>{children}</Badge>;
}

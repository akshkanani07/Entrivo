import { AlertTriangle, CheckCircle2, Circle, Info, ShieldAlert } from "lucide-react";
import { StatusPill } from "@/components/ui/StatusPill";
import { getVisitorStatusTone } from "@/lib/visitor-status";

export function VisitorStatusPill({ status, label }: { status: string; label: string }) {
  const tone = getVisitorStatusTone(status);
  const Icon = tone === "success" ? CheckCircle2 : tone === "info" ? Info : tone === "warning" ? AlertTriangle : tone === "danger" ? ShieldAlert : Circle;
  return <StatusPill tone={tone}><span className="inline-flex items-center gap-1"><Icon aria-hidden="true" className="h-3.5 w-3.5" />{label}</span></StatusPill>;
}

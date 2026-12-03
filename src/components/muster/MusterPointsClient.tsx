"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { z } from "zod";
import { ChevronLeft, MapPin, Pencil, Plus, X } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/alert";
import { EmptyState, Skeleton } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const pointSchema = z.object({
  id: z.string(),
  officeId: z.string(),
  name: z.string(),
  location: z.string(),
  isActive: z.boolean(),
  office: z.object({ id: z.string(), name: z.string() }),
});
const pointsResponseSchema = z.object({
  success: z.literal(true),
  data: z.array(pointSchema),
});
const pointFormSchema = z.object({
  officeId: z.string().trim().min(1),
  name: z.string().trim().min(2).max(120),
  location: z.string().trim().min(2).max(500),
});

type Office = { id: string; name: string };
type MusterPoint = z.infer<typeof pointSchema>;
type PointForm = z.infer<typeof pointFormSchema>;

export function MusterPointsClient({
  offices,
  canManage,
}: {
  offices: Office[];
  canManage: boolean;
}) {
  const t = useTranslations("muster");
  const [points, setPoints] = useState<MusterPoint[]>([]);
  const [form, setForm] = useState<PointForm>({
    officeId: offices[0]?.id ?? "",
    name: "",
    location: "",
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingDeactivation, setPendingDeactivation] = useState<MusterPoint | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const query = canManage ? "?includeInactive=true" : "";
      const response = await fetch(`/api/muster/points${query}`, { cache: "no-store" });
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(t("pointsLoadFailed"));
      setPoints(pointsResponseSchema.parse(body).data);
      setError("");
    } catch {
      setError(t("pointsLoadFailed"));
    } finally {
      setLoading(false);
    }
  }, [canManage, t]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const clearForm = () => {
    setEditingId(null);
    setForm({ officeId: offices[0]?.id ?? "", name: "", location: "" });
  };

  const editPoint = (point: MusterPoint) => {
    setEditingId(point.id);
    setForm({ officeId: point.officeId, name: point.name, location: point.location });
    setError("");
  };

  const savePoint = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canManage) return;
    const parsed = pointFormSchema.safeParse(form);
    if (!parsed.success) {
      setError(t("pointsInvalidForm"));
      return;
    }
    setSaving(true);
    setError("");
    try {
      const response = await fetch(
        editingId ? `/api/muster/points/${encodeURIComponent(editingId)}` : "/api/muster/points",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(parsed.data),
        }
      );
      const body: unknown = await response.json();
      if (!response.ok) {
        const message = body && typeof body === "object" && "error" in body ? String(body.error) : t("pointsSaveFailed");
        throw new Error(message);
      }
      clearForm();
      await refresh();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : t("pointsSaveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const togglePoint = async (point: MusterPoint, active: boolean) => {
    setSaving(true);
    setError("");
    try {
      const response = active
        ? await fetch(`/api/muster/points/${encodeURIComponent(point.id)}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ isActive: true }),
          })
        : await fetch(`/api/muster/points/${encodeURIComponent(point.id)}`, { method: "DELETE" });
      const body: unknown = await response.json();
      if (!response.ok) {
        const message = body && typeof body === "object" && "error" in body ? String(body.error) : t("pointsUpdateFailed");
        throw new Error(message);
      }
      setPendingDeactivation(null);
      await refresh();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : t("pointsUpdateFailed"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="space-y-6">
      <header>
        <Link href="/muster" className="mb-3 inline-flex min-h-10 items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
          <ChevronLeft className="h-4 w-4" /> {t("backToMuster")}
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{t("pointsTitle")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("pointsDescription")}</p>
      </header>

      {error && (
        <Alert variant="destructive" className="flex flex-col gap-3 rounded-xl border-destructive/30 bg-destructive/10 sm:flex-row sm:items-center sm:justify-between">
          <p>{error}</p>
          <Button type="button" variant="secondary" onClick={() => void refresh()} disabled={loading}>{t("retry")}</Button>
        </Alert>
      )}

      {canManage && (
        <form onSubmit={savePoint} className="grid gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm md:grid-cols-2">
          <label htmlFor="muster-point-name" className="space-y-1 text-sm font-medium text-foreground">
            {t("pointsName")}
            <Input id="muster-point-name" required minLength={2} maxLength={120} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} className="h-10 rounded-xl bg-background text-sm" />
          </label>
          <label htmlFor="muster-point-location" className="space-y-1 text-sm font-medium text-foreground">
            {t("pointsLocation")}
            <Input id="muster-point-location" required minLength={2} maxLength={500} value={form.location} onChange={(event) => setForm((current) => ({ ...current, location: event.target.value }))} className="h-10 rounded-xl bg-background text-sm" />
          </label>
          <label htmlFor="muster-point-office" className="space-y-1 text-sm font-medium text-foreground md:col-span-2">
            {t("pointsOffice")}
            <Select value={form.officeId} onValueChange={(officeId) => setForm((current) => ({ ...current, officeId }))}>
              <SelectTrigger id="muster-point-office" aria-required="true" className="h-10 rounded-xl bg-background text-foreground">
                <SelectValue placeholder={t("pointsSelectOffice")} />
              </SelectTrigger>
              <SelectContent>
                {offices.map((office) => <SelectItem key={office.id} value={office.id}>{office.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </label>
          <div className="flex flex-wrap gap-2 md:col-span-2">
            <Button type="submit" size="lg" className="h-10 rounded-xl" disabled={saving || !offices.length}>
              <Plus className="h-4 w-4" /> {saving ? t("pointsSaving") : editingId ? t("pointsSaveChanges") : t("pointsCreate")}
            </Button>
            {editingId && (
              <Button type="button" variant="outline" size="lg" className="h-10 rounded-xl" disabled={saving} onClick={clearForm}>
                <X className="h-4 w-4" /> {t("cancel")}
              </Button>
            )}
          </div>
        </form>
      )}

      <section className="space-y-3">
        {loading && (
          <div className="space-y-3" role="status" aria-label={t("pointsLoading")}>
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
          </div>
        )}
        {points.map((point) => (
          <article key={point.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div>
                <h2 className="font-semibold text-foreground">{point.name}</h2>
                <p className="text-sm text-muted-foreground">{point.location} · {point.office.name}</p>
                <Badge tone={point.isActive ? "success" : "neutral"} className="mt-2 rounded-full">
                  {point.isActive ? t("pointsActive") : t("pointsInactive")}
                </Badge>
              </div>
            </div>
            {canManage && (
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" className="h-10 rounded-xl" disabled={saving} onClick={() => editPoint(point)}>
                  <Pencil className="h-4 w-4" /> {t("pointsEdit")}
                </Button>
                {point.isActive ? (
                  <Button type="button" variant="outline" className="h-10 rounded-xl border-warning/40 text-warning hover:bg-warning/10 hover:text-warning" disabled={saving} onClick={() => setPendingDeactivation(point)}>
                    {t("pointsDeactivate")}
                  </Button>
                ) : (
                  <Button type="button" variant="outline" className="h-10 rounded-xl border-success/40 text-success hover:bg-success/10 hover:text-success" disabled={saving} onClick={() => void togglePoint(point, true)}>
                    {t("pointsActivate")}
                  </Button>
                )}
              </div>
            )}
          </article>
        ))}
        {!loading && points.length === 0 && !error && (
          <div className="rounded-2xl border border-border bg-card shadow-sm">
            <EmptyState title={t("pointsEmpty")} description={t("pointsEmptyDescription")} icon={<MapPin className="h-6 w-6" />} />
          </div>
        )}
      </section>

      <ConfirmDialog
        isOpen={pendingDeactivation !== null}
        onClose={() => setPendingDeactivation(null)}
        onConfirm={() => {
          if (pendingDeactivation) void togglePoint(pendingDeactivation, false);
        }}
        title={t("pointsDeactivateTitle")}
        description={t("pointsDeactivateDescription")}
        confirmLabel={t("pointsDeactivate")}
        cancelLabel={t("cancel")}
        variant="warning"
        isLoading={saving}
      />
    </main>
  );
}

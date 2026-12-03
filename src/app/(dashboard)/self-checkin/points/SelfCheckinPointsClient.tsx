"use client";

import { useCallback, useEffect, useState } from "react";

type Office = { id: string; name: string };
type Point = {
  id: string;
  officeId: string;
  name: string;
  status: "ACTIVE" | "DISABLED";
  office: { name: string };
};

export function SelfCheckinPointsClient({ offices }: { offices: Office[] }) {
  const [points, setPoints] = useState<Point[]>([]);
  const [officeId, setOfficeId] = useState(offices[0]?.id || "");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/self-checkin/points", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "Could not load check-in points.");
      setPoints(result.data);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load check-in points.");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const createPoint = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/self-checkin/points", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ officeId, name }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "Could not create point.");
      setName("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create point.");
    } finally {
      setBusy(false);
    }
  };

  const togglePoint = async (point: Point) => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/self-checkin/points/${encodeURIComponent(point.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: point.status === "ACTIVE" ? "DISABLED" : "ACTIVE" }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "Could not update point.");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update point.");
    } finally {
      setBusy(false);
    }
  };

  const rotateQr = async (point: Point) => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/self-checkin/points/${encodeURIComponent(point.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rotateQrSecret: true }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "Could not rotate QR signing version.");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not rotate QR signing version.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="space-y-6 p-6">
      <header>
        <h1 className="text-2xl font-bold text-foreground">Self check-in points</h1>
        <p className="text-sm text-muted-foreground">Create desk points and open the rotating QR display on a reception tablet.</p>
      </header>
      {error && <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}
      <form onSubmit={createPoint} className="grid gap-3 rounded-2xl border border-border bg-card/70 p-5 md:grid-cols-[1fr_1fr_auto]">
        <input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} placeholder="Desk name" className="rounded-lg border border-border bg-card px-3 py-2 text-foreground" />
        <select required value={officeId} onChange={(event) => setOfficeId(event.target.value)} className="rounded-lg border border-border bg-card px-3 py-2 text-foreground">
          <option value="">Select office</option>
          {offices.map((office) => <option key={office.id} value={office.id}>{office.name}</option>)}
        </select>
        <button type="submit" disabled={busy || !offices.length} className="rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-50">Add point</button>
      </form>
      <section className="grid gap-3">
        {points.map((point) => (
          <article key={point.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-card/70 p-5 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="font-semibold text-foreground">{point.name}</h2>
              <p className="text-sm text-muted-foreground">{point.office.name} · {point.status}</p>
            </div>
            <div className="flex gap-2">
              {point.status === "ACTIVE" && <a href={`/desk-display/${encodeURIComponent(point.id)}`} target="_blank" rel="noreferrer" className="rounded-lg border border-primary/30 px-4 py-2 text-sm font-semibold text-primary">Open QR display</a>}
              <button type="button" disabled={busy} onClick={() => void rotateQr(point)} className="rounded-lg border border-warning/30 px-4 py-2 text-sm text-warning disabled:opacity-50">Invalidate QR</button>
              <button type="button" disabled={busy} onClick={() => void togglePoint(point)} className="rounded-lg border border-border px-4 py-2 text-sm text-muted-foreground disabled:opacity-50">{point.status === "ACTIVE" ? "Disable" : "Enable"}</button>
            </div>
          </article>
        ))}
        {points.length === 0 && <p className="rounded-2xl border border-border bg-card/50 p-6 text-center text-muted-foreground">No desk points have been configured.</p>}
      </section>
    </main>
  );
}

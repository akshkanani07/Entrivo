"use client";

import { useState } from "react";
import Link from "next/link";

interface SeriesItem {
  id: string;
  status: string;
  startDate: string;
  startTime: string;
  endTime: string;
  rule: { frequency: string; interval: number; byWeekday: number[] };
  visitor: { id: string; name: string; company: string | null } | null;
  hostEmployee: { id: string; user: { name: string } };
}

interface SelectItem {
  id: string;
  name: string;
  company?: string | null;
}

const weekdays = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 0, label: "Sun" },
];

export function InvitationSeriesManager({
  initialSeries,
  visitors,
  employees,
  currentEmployeeId,
  timezone,
}: {
  initialSeries: SeriesItem[];
  visitors: SelectItem[];
  employees: Array<{ id: string; name: string }>;
  currentEmployeeId?: string | null;
  timezone: string;
}) {
  const [series, setSeries] = useState(initialSeries);
  const [visitorId, setVisitorId] = useState(visitors[0]?.id || "");
  const [hostEmployeeId, setHostEmployeeId] = useState(currentEmployeeId || employees[0]?.id || "");
  const [frequency, setFrequency] = useState<"WEEKLY" | "DAILY" | "MONTHLY">("WEEKLY");
  const [byWeekday, setByWeekday] = useState<number[]>([1, 3]);
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date(Date.now() + 90 * 86_400_000).toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("11:00");
  const [purpose, setPurpose] = useState("Recurring vendor visit");
  const [editScope, setEditScope] = useState<"ONE" | "THIS_AND_FUTURE" | "SERIES">("SERIES");
  const [occurrenceDate, setOccurrenceDate] = useState(new Date().toISOString().slice(0, 10));
  const [editStartTime, setEditStartTime] = useState("");
  const [editEndTime, setEditEndTime] = useState("");
  const [editPurpose, setEditPurpose] = useState("");
  const [skipHolidays, setSkipHolidays] = useState(true);
  const [skipped, setSkipped] = useState<Array<{ date: string; reason: string }>>([]);
  const [warnings, setWarnings] = useState<Array<{ date: string; reason: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const createSeries = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSkipped([]);
    setWarnings([]);
    try {
      const response = await fetch("/api/invitation-series", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hostEmployeeId,
          visitorId,
          rule: { frequency, byWeekday: frequency === "WEEKLY" ? byWeekday : [], interval: 1 },
          startDate,
          endDate,
          startTime,
          endTime,
          purpose,
          timezone,
          skipHolidays,
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Failed to create series.");
      setSkipped(body.materialized.skippedDates);
      setWarnings(body.materialized.warnings);
      setSeries((current) => [body.data, ...current]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Failed to create series.");
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (item: SeriesItem, action: "PAUSE" | "RESUME" | "CANCEL") => {
    setError(null);
    try {
      const response = await fetch(`/api/invitation-series/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, scope: "SERIES" }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Failed to update series.");
      setSeries((current) =>
        current.map((entry) =>
          entry.id === item.id
            ? { ...entry, status: action === "PAUSE" ? "PAUSED" : action === "CANCEL" ? "ENDED" : "ACTIVE" }
            : entry
        )
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Failed to update series.");
    }
  };

  const updateOccurrence = async (item: SeriesItem) => {
    setError(null);
    try {
      const response = await fetch(`/api/invitation-series/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "EDIT",
          scope: editScope,
          ...(editScope === "SERIES" ? {} : { occurrenceDate }),
          ...(editStartTime ? { startTime: editStartTime } : {}),
          ...(editEndTime ? { endTime: editEndTime } : {}),
          ...(editPurpose ? { purpose: editPurpose } : {}),
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Failed to edit recurring visits.");
      setNotice(`Updated ${body.updated} occurrence(s).`);
      setEditStartTime("");
      setEditEndTime("");
      setEditPurpose("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Failed to edit recurring visits.");
    }
  };

  const cancelSelected = async (item: SeriesItem) => {
    setError(null);
    try {
      const response = await fetch(`/api/invitation-series/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CANCEL",
          scope: editScope,
          ...(editScope === "SERIES" ? {} : { occurrenceDate }),
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Failed to cancel recurring visits.");
      setNotice(`Cancelled ${body.cancelled} occurrence(s).`);
      if (editScope === "SERIES" || editScope === "THIS_AND_FUTURE") {
        setSeries((current) => current.map((entry) => entry.id === item.id ? { ...entry, status: "ENDED" } : entry));
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Failed to cancel recurring visits.");
    }
  };

  const toggleWeekday = (day: number) =>
    setByWeekday((current) =>
      current.includes(day) ? current.filter((value) => value !== day) : [...current, day].sort()
    );

  return (
    <div className="space-y-6">
      {error && <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}
      {notice && <div role="status" className="rounded-lg border border-success/30 bg-success/10 p-3 text-sm text-success">{notice}</div>}
      <form onSubmit={createSeries} className="glass-card space-y-4 rounded-2xl border border-border p-5">
        <h2 className="text-lg font-bold text-foreground">Create a recurring visit</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm text-muted-foreground">Regular vendor
            <select required value={visitorId} onChange={(event) => setVisitorId(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-foreground">
              {visitors.map((visitor) => <option key={visitor.id} value={visitor.id}>{visitor.name} · {visitor.company || "Guest"}</option>)}
            </select>
          </label>
          <label className="text-sm text-muted-foreground">Host
            <select required value={hostEmployeeId} onChange={(event) => setHostEmployeeId(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-foreground">
              {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
            </select>
          </label>
          <label className="text-sm text-muted-foreground">Frequency
            <select value={frequency} onChange={(event) => setFrequency(event.target.value as typeof frequency)} className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-foreground">
              <option value="WEEKLY">Weekly</option><option value="DAILY">Daily</option><option value="MONTHLY">Monthly</option>
            </select>
          </label>
          <label className="text-sm text-muted-foreground">Starts
            <input required type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-foreground" />
          </label>
          <label className="text-sm text-muted-foreground">Until
            <input required type="date" min={startDate} value={endDate} onChange={(event) => setEndDate(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-foreground" />
          </label>
          <label className="text-sm text-muted-foreground">Purpose
            <input required maxLength={300} value={purpose} onChange={(event) => setPurpose(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-foreground" />
          </label>
          <label className="text-sm text-muted-foreground">Start time
            <input required type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-foreground" />
          </label>
          <label className="text-sm text-muted-foreground">End time
            <input required type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-foreground" />
          </label>
        </div>
        {frequency === "WEEKLY" && (
          <fieldset>
            <legend className="mb-2 text-sm text-muted-foreground">Repeat on</legend>
            <div className="flex flex-wrap gap-2">
              {weekdays.map((day) => (
                <label key={day.value} className="flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground">
                  <input type="checkbox" checked={byWeekday.includes(day.value)} onChange={() => toggleWeekday(day.value)} />{day.label}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" checked={skipHolidays} onChange={(event) => setSkipHolidays(event.target.checked)} />
          Skip organization holidays and dates blocked by working-hours policy
        </label>
        <button disabled={busy || !visitorId || !hostEmployeeId || (frequency === "WEEKLY" && !byWeekday.length)} className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">
          {busy ? "Creating…" : "Create series"}
        </button>
      </form>

      {skipped.length > 0 && (
        <section className="rounded-xl border border-warning/30 bg-warning/10 p-4">
          <h3 className="font-semibold text-warning">Skipped dates</h3>
          <ul className="mt-2 list-inside list-disc text-sm text-warning">
            {skipped.map((item) => <li key={`${item.date}-${item.reason}`}>{item.date}: {item.reason}</li>)}
          </ul>
        </section>
      )}
      {warnings.length > 0 && (
        <section className="rounded-xl border border-info/30 bg-info/10 p-4">
          <h3 className="font-semibold text-info">Created with schedule warnings</h3>
          <ul className="mt-2 list-inside list-disc text-sm text-info">
            {warnings.map((item) => <li key={`${item.date}-${item.reason}`}>{item.date}: {item.reason}</li>)}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-foreground">Visit series</h2>
        {series.map((item) => (
          <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/70 p-4">
            <div>
              <p className="font-semibold text-foreground">{item.visitor?.name || "Group"} · {item.hostEmployee.user.name}</p>
              <p className="text-xs text-muted-foreground">{item.rule.frequency.toLowerCase()} · {item.startTime}-{item.endTime} · from {item.startDate.slice(0, 10)}</p>
              <p className="text-xs text-muted-foreground">{item.status}</p>
              <Link href={`/api/invitation-series/${item.id}/calendar`} prefetch={false} download className="text-xs text-primary underline">Download recurring .ics</Link>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <label className="text-xs text-muted-foreground">Apply changes to
                  <select value={editScope} onChange={(event) => setEditScope(event.target.value as typeof editScope)} className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-foreground">
                    <option value="ONE">One occurrence</option>
                    <option value="THIS_AND_FUTURE">This and future</option>
                    <option value="SERIES">Whole series</option>
                  </select>
                </label>
                {editScope !== "SERIES" && (
                  <label className="text-xs text-muted-foreground">Occurrence date
                    <input type="date" value={occurrenceDate} onChange={(event) => setOccurrenceDate(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-foreground" />
                  </label>
                )}
                <label className="text-xs text-muted-foreground">New start time
                  <input type="time" value={editStartTime} onChange={(event) => setEditStartTime(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-foreground" />
                </label>
                <label className="text-xs text-muted-foreground">New end time
                  <input type="time" value={editEndTime} onChange={(event) => setEditEndTime(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-foreground" />
                </label>
                <label className="text-xs text-muted-foreground sm:col-span-2">New purpose
                  <input maxLength={300} value={editPurpose} onChange={(event) => setEditPurpose(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-foreground" />
                </label>
                <div className="flex flex-wrap gap-2 sm:col-span-2">
                  <button type="button" onClick={() => updateOccurrence(item)} className="rounded-lg bg-primary/10 px-3 py-2 text-xs text-primary-foreground">Save edit</button>
                  <button type="button" onClick={() => cancelSelected(item)} className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">Cancel selection</button>
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              {item.status === "ACTIVE"
                ? <button onClick={() => setStatus(item, "PAUSE")} className="rounded-lg bg-muted px-3 py-2 text-xs text-foreground">Pause</button>
                : item.status === "PAUSED"
                  ? <button onClick={() => setStatus(item, "RESUME")} className="rounded-lg bg-primary/10 px-3 py-2 text-xs text-primary-foreground">Resume</button>
                  : null}
              {item.status !== "ENDED" && <button onClick={() => setStatus(item, "CANCEL")} className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">Cancel all</button>}
            </div>
          </article>
        ))}
        {!series.length && <p className="text-sm text-muted-foreground">No recurring visits yet.</p>}
      </section>
    </div>
  );
}

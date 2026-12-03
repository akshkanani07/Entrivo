"use client";

import { useState } from "react";
import Link from "next/link";

interface VisitorRow {
  name: string;
  email: string;
  phone: string;
  company: string;
  visitorTypeId: string;
}

export function GroupInvitationForm({
  employees,
  visitorTypes,
  currentEmployeeId,
  maxGroupSize,
}: {
  employees: Array<{ id: string; name: string }>;
  visitorTypes: Array<{ id: string; name: string }>;
  currentEmployeeId?: string | null;
  maxGroupSize: number;
}) {
  const [hostEmployeeId, setHostEmployeeId] = useState(currentEmployeeId || employees[0]?.id || "");
  const [scheduledDate, setScheduledDate] = useState(new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("11:00");
  const [purpose, setPurpose] = useState("");
  const [inputMode, setInputMode] = useState<"MANUAL" | "CSV">("MANUAL");
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [visitors, setVisitors] = useState<VisitorRow[]>([
    { name: "", email: "", phone: "", company: "", visitorTypeId: "" },
    { name: "", email: "", phone: "", company: "", visitorTypeId: "" },
  ]);
  const [result, setResult] = useState<{ invitationId: string; status: string; warnings?: string[]; visitors: Array<{ id: string; name: string; passUrl: string; preRegistrationUrl: string }> } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const updateVisitor = (index: number, field: keyof VisitorRow, value: string) => {
    setVisitors((current) => current.map((visitor, position) =>
      position === index ? { ...visitor, [field]: value } : visitor
    ));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const requestBody = {
          hostEmployeeId,
          scheduledDate,
          startTime,
          endTime,
          purpose,
          visitors: visitors.map(({ visitorTypeId, ...visitor }) => ({
            ...visitor,
            ...(visitorTypeId ? { visitorTypeId } : {}),
          })),
        };
      let response: Response;
      if (inputMode === "CSV") {
        if (!csvFile) throw new Error("Choose a group CSV file.");
        const formData = new FormData();
        formData.set("hostEmployeeId", hostEmployeeId);
        formData.set("scheduledDate", scheduledDate);
        formData.set("startTime", startTime);
        formData.set("endTime", endTime);
        formData.set("purpose", purpose);
        formData.set("file", csvFile);
        response = await fetch("/api/invitations/group", { method: "POST", body: formData });
      } else {
        response = await fetch("/api/invitations/group", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(requestBody),
        });
      }
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Failed to create group invitation.");
      setResult({ ...body.data, warnings: body.warnings || [] });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Failed to create group invitation.");
    } finally {
      setLoading(false);
    }
  };

  if (result) {
    return (
      <section className="glass-card space-y-4 rounded-2xl border border-success/30 p-6">
        <h2 className="text-xl font-bold text-foreground">Group invitation created</h2>
        <p className="text-sm text-muted-foreground">{result.visitors.length} individual passes issued · {result.status}</p>
        {result.warnings?.map((warning) => <p key={warning} className="text-sm text-warning">{warning}</p>)}
        <ul className="divide-y divide-slate-800">
          {result.visitors.map((visitor) => (
            <li key={visitor.id} className="flex flex-wrap justify-between gap-3 py-3 text-sm">
              <span className="text-foreground">{visitor.name}</span>
              <span className="flex gap-3">
                <a className="text-primary underline" href={visitor.passUrl} target="_blank" rel="noreferrer">Pass</a>
                <a className="text-primary underline" href={visitor.preRegistrationUrl} target="_blank" rel="noreferrer">Pre-register</a>
              </span>
            </li>
          ))}
        </ul>
        <button onClick={() => setResult(null)} className="rounded-lg bg-muted px-3 py-2 text-sm text-foreground">Create another group</button>
      </section>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      {error && <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}
      <section className="glass-card grid gap-4 rounded-2xl border border-border p-5 sm:grid-cols-2">
        <label className="text-sm text-muted-foreground">Host
          <select required value={hostEmployeeId} onChange={(event) => setHostEmployeeId(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-foreground">
            {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
          </select>
        </label>
        <label className="text-sm text-muted-foreground">Visit date
          <input required type="date" value={scheduledDate} onChange={(event) => setScheduledDate(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-foreground" />
        </label>
        <label className="text-sm text-muted-foreground">Start
          <input required type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-foreground" />
        </label>
        <label className="text-sm text-muted-foreground">End
          <input required type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-foreground" />
        </label>
        <label className="text-sm text-muted-foreground sm:col-span-2">Purpose
          <input required maxLength={300} value={purpose} onChange={(event) => setPurpose(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-foreground" />
        </label>
      </section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2 text-sm">
          <button type="button" onClick={() => setInputMode("MANUAL")} className={`rounded-lg px-3 py-2 ${inputMode === "MANUAL" ? "bg-primary/10 text-foreground" : "bg-muted text-muted-foreground"}`}>Manual rows</button>
          <button type="button" onClick={() => setInputMode("CSV")} className={`rounded-lg px-3 py-2 ${inputMode === "CSV" ? "bg-primary/10 text-foreground" : "bg-muted text-muted-foreground"}`}>CSV upload</button>
        </div>
        {inputMode === "MANUAL" && (
          <>
        <h2 className="text-lg font-bold text-foreground">Visitors ({visitors.length}/{maxGroupSize})</h2>
        <button type="button" disabled={visitors.length >= maxGroupSize} onClick={() => setVisitors((current) => [...current, { name: "", email: "", phone: "", company: "", visitorTypeId: "" }])} className="rounded-lg bg-muted px-3 py-2 text-sm text-foreground disabled:opacity-50">Add visitor</button>
          </>
        )}
      </div>
      {inputMode === "CSV" ? (
        <section className="glass-card space-y-3 rounded-xl border border-border p-4">
          <p className="text-sm text-muted-foreground">Upload UTF-8 CSV with name, email, phone, and company columns. The organization group-size and upload-size limits apply.</p>
          <Link href="/api/invitations/group/template" prefetch={false} download className="text-sm text-primary underline">Download group CSV template</Link>
          <input required type="file" accept=".csv,text/csv" onChange={(event) => setCsvFile(event.target.files?.[0] || null)} className="block w-full text-sm text-muted-foreground" />
        </section>
      ) : (
      <div className="space-y-3">
        {visitors.map((visitor, index) => (
          <section key={index} className="glass-card grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-2">
            <div className="flex items-center justify-between sm:col-span-2">
              <h3 className="font-semibold text-foreground">Visitor {index + 1}</h3>
              {visitors.length > 2 && <button type="button" onClick={() => setVisitors((current) => current.filter((_, position) => position !== index))} className="text-xs text-destructive">Remove</button>}
            </div>
            <label className="text-xs text-muted-foreground">Name<input required maxLength={120} value={visitor.name} onChange={(event) => updateVisitor(index, "name", event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-foreground" /></label>
            <label className="text-xs text-muted-foreground">Email<input required type="email" maxLength={254} value={visitor.email} onChange={(event) => updateVisitor(index, "email", event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-foreground" /></label>
            <label className="text-xs text-muted-foreground">Phone<input required type="tel" maxLength={30} value={visitor.phone} onChange={(event) => updateVisitor(index, "phone", event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-foreground" /></label>
            <label className="text-xs text-muted-foreground">Company<input maxLength={120} value={visitor.company} onChange={(event) => updateVisitor(index, "company", event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-foreground" /></label>
            <label className="text-xs text-muted-foreground sm:col-span-2">Visitor type
              <select value={visitor.visitorTypeId} onChange={(event) => updateVisitor(index, "visitorTypeId", event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-foreground">
                <option value="">Default</option>
                {visitorTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
              </select>
            </label>
          </section>
        ))}
      </div>
      )}
      <button disabled={loading || (inputMode === "CSV" && !csvFile)} className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">
        {loading ? "Creating group…" : "Create group invitation"}
      </button>
    </form>
  );
}

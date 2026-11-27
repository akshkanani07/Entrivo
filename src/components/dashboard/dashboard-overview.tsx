"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, ChevronDown, Pause, Play, RefreshCw } from "lucide-react";

/* ---------- Types (the API route must return exactly this shape) ---------- */
export type Range = "today" | "7d" | "30d";
type Tone = "red" | "amber" | "blue";

export type OverviewData = {
  emergency: { title: string; startedAt: string } | null;
  onSite: { value: number; capacity: number; byFloor: { label: string; value: number }[] };
  attention: { label: string; hint: string; count: number; href: string; tone: Tone }[];
  kpis: { key: string; label: string; value: number; suffix?: string; delta: number; href: string; spark: number[] }[];
  traffic: { label: string; checkIns: number; checkOuts: number }[];
  upcoming: { id: string; visitor: string; host: string; time: string; href: string }[];
  activity: { id: string; text: string; ago: string; kind: "in" | "out" | "approval" | "delivery" | "muster" }[];
  mix: { label: string; value: number }[];
  nps: { score: number; responses: number } | null;
  setup: { done: number; total: number; items: { label: string; done: boolean; href: string }[] };
};

/* ---------- Sample data (shown only while the API is not connected) ---------- */
const SAMPLE: OverviewData = {
  emergency: { title: "Fire drill", startedAt: new Date(Date.now() - 9 * 60000).toISOString() },
  onSite: {
    value: 42,
    capacity: 120,
    byFloor: [
      { label: "Ground", value: 18 },
      { label: "Floor 1", value: 15 },
      { label: "Floor 2", value: 9 },
    ],
  },
  attention: [
    { label: "Approvals waiting", hint: "Hosts have not responded", count: 5, href: "/visitors?status=pending", tone: "amber" },
    { label: "Overdue check-outs", hint: "Past their expected leave time", count: 3, href: "/visitors?status=overdue", tone: "red" },
    { label: "Contractor documents expiring", hint: "Within 14 days", count: 2, href: "/contractors", tone: "amber" },
    { label: "New feedback", hint: "Unread in the inbox", count: 7, href: "/feedback", tone: "blue" },
  ],
  kpis: [
    { key: "in", label: "Check-ins", value: 64, delta: 12, href: "/visitors", spark: [4, 7, 6, 9, 12, 10, 16] },
    { key: "exp", label: "Expected today", value: 28, delta: -4, href: "/invitations", spark: [10, 8, 12, 9, 11, 7, 9] },
    { key: "apr", label: "Pending approvals", value: 5, delta: 25, href: "/visitors?status=pending", spark: [1, 2, 1, 3, 2, 4, 5] },
    { key: "del", label: "Deliveries waiting", value: 6, delta: 0, href: "/deliveries", spark: [2, 3, 2, 4, 5, 4, 6] },
    { key: "park", label: "Parking occupied", value: 68, suffix: "%", delta: 6, href: "/parking", spark: [40, 52, 55, 60, 62, 66, 68] },
  ],
  traffic: ["8", "9", "10", "11", "12", "1", "2", "3", "4", "5"].map((h, i) => ({
    label: h,
    checkIns: [3, 9, 14, 11, 7, 10, 13, 8, 5, 2][i],
    checkOuts: [0, 2, 5, 8, 10, 6, 7, 11, 9, 6][i],
  })),
  upcoming: [
    { id: "1", visitor: "Neha Shah", host: "Rakesh Patel", time: "4:30 PM", href: "/invitations/1" },
    { id: "2", visitor: "Imran Qureshi", host: "Dhara Mehta", time: "5:00 PM", href: "/invitations/2" },
    { id: "3", visitor: "Courier, BlueDart", host: "Reception", time: "5:15 PM", href: "/invitations/3" },
  ],
  activity: [
    { id: "a", text: "Neha Shah checked in at the front desk", ago: "2 min ago", kind: "in" },
    { id: "b", text: "Visit approved by Rakesh Patel", ago: "6 min ago", kind: "approval" },
    { id: "c", text: "Parcel received for Dhara Mehta", ago: "14 min ago", kind: "delivery" },
    { id: "d", text: "Imran Qureshi checked out", ago: "21 min ago", kind: "out" },
    { id: "e", text: "Fire drill started by security", ago: "33 min ago", kind: "muster" },
  ],
  mix: [
    { label: "Guests", value: 46 },
    { label: "Contractors", value: 22 },
    { label: "Interviews", value: 18 },
    { label: "Deliveries", value: 14 },
  ],
  nps: { score: 54, responses: 38 },
  setup: {
    done: 4,
    total: 12,
    items: [
      { label: "Complete organization profile", done: false, href: "/settings/organization" },
      { label: "Add floors", done: false, href: "/settings/floors" },
      { label: "Add security zones", done: false, href: "/settings/zones" },
      { label: "Configure an NDA template", done: false, href: "/settings/documents" },
      { label: "Verify email notifications", done: false, href: "/settings/email" },
      { label: "Pair a check-in kiosk", done: false, href: "/settings/kiosks" },
    ],
  },
};

/* ---------- Data hook ---------- */
function useOverview(range: Range, branch: string, paused: boolean) {
  const [data, setData] = useState<OverviewData>(SAMPLE);
  const [live, setLive] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => setTick((t) => t + 1), 30_000);
    return () => clearInterval(id);
  }, [paused]);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`/api/dashboard/overview?range=${range}&branchId=${encodeURIComponent(branch)}`, { signal: ctrl.signal })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json() as Promise<OverviewData>;
      })
      .then((d) => {
        setData(d);
        setLive(true);
        setUpdatedAt(new Date());
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setLive(false);
      });
    return () => ctrl.abort();
  }, [range, branch, tick]);

  return { data, live, updatedAt, refresh: () => setTick((t) => t + 1) };
}

/* ---------- Small pieces ---------- */
const card = "rounded-xl border border-white/10 bg-white/[0.03]";
const toneDot: Record<Tone, string> = { red: "bg-rose-500", amber: "bg-amber-400", blue: "bg-sky-400" };
const kindDot: Record<OverviewData["activity"][number]["kind"], string> = {
  in: "bg-emerald-400",
  out: "bg-slate-400",
  approval: "bg-indigo-400",
  delivery: "bg-amber-400",
  muster: "bg-rose-500",
};

function Spark({ values }: { values: number[] }) {
  const w = 88, h = 28;
  const min = Math.min(...values), max = Math.max(...values);
  const pts = values
    .map((v, i) => `${(i / (values.length - 1)) * w},${h - 3 - ((v - min) / (max - min || 1)) * (h - 6)}`)
    .join(" ");
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" className="text-indigo-400">
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

function Delta({ value }: { value: number }) {
  if (value === 0) return <span className="text-xs text-slate-500">No change</span>;
  const up = value > 0;
  return (
    <span className={`text-xs font-medium tabular-nums ${up ? "text-emerald-400" : "text-rose-400"}`}>
      {up ? "+" : ""}
      {value}% vs previous
    </span>
  );
}

function TrafficChart({ rows }: { rows: OverviewData["traffic"] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720, H = 230, L = 30, R = 8, T = 12, B = 26;
  const max = Math.max(...rows.flatMap((r) => [r.checkIns, r.checkOuts]), 1);
  const x = (i: number) => L + (i / Math.max(rows.length - 1, 1)) * (W - L - R);
  const y = (v: number) => H - B - (v / max) * (H - T - B);
  const path = (k: "checkIns" | "checkOuts") => rows.map((r, i) => `${i ? "L" : "M"}${x(i)},${y(r[k])}`).join(" ");
  const area = `${path("checkIns")} L${x(rows.length - 1)},${H - B} L${x(0)},${H - B} Z`;
  const active = hover === null ? null : rows[hover];
  return (
    <div>
      <p className="mb-2 h-5 text-sm tabular-nums text-slate-300" aria-live="polite">
        {active ? `${active.label}: ${active.checkIns} in, ${active.checkOuts} out` : "Hover over the chart for exact counts"}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Check-ins and check-outs over time">
        <defs>
          <linearGradient id="inFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#818cf8" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#818cf8" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(max * t)} y2={y(max * t)} stroke="white" strokeOpacity="0.07" />
            <text x={L - 6} y={y(max * t) + 4} textAnchor="end" fontSize="10" fill="#64748b">
              {Math.round(max * t)}
            </text>
          </g>
        ))}
        <path d={area} fill="url(#inFill)" />
        <path d={path("checkIns")} fill="none" stroke="#818cf8" strokeWidth="2.25" strokeLinejoin="round" />
        <path d={path("checkOuts")} fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 4" strokeLinejoin="round" />
        {rows.map((r, i) => (
          <text key={r.label + i} x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="#64748b">
            {r.label}
          </text>
        ))}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="white" strokeOpacity="0.2" />}
        {rows.map((_, i) => (
          <rect
            key={i}
            x={x(i) - (W - L - R) / rows.length / 2}
            y={T}
            width={(W - L - R) / rows.length}
            height={H - T - B}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
          />
        ))}
      </svg>
      <div className="mt-1 flex gap-5 text-xs text-slate-400">
        <span className="flex items-center gap-2"><span className="h-0.5 w-5 bg-indigo-400" /> Check-ins</span>
        <span className="flex items-center gap-2"><span className="h-0 w-5 border-t-2 border-dashed border-slate-400" /> Check-outs</span>
      </div>
    </div>
  );
}

function Mix({ rows }: { rows: OverviewData["mix"] }) {
  const total = rows.reduce((s, r) => s + r.value, 0) || 1;
  const colors = ["#818cf8", "#38bdf8", "#34d399", "#fbbf24"];
  const r = 38, c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex items-center gap-5">
      <svg width="104" height="104" viewBox="0 0 100 100" role="img" aria-label="Visitor type mix">
        <g transform="rotate(-90 50 50)">
          {rows.map((row, i) => {
            const len = (row.value / total) * c;
            const el = (
              <circle key={row.label} cx="50" cy="50" r={r} fill="none" stroke={colors[i % colors.length]} strokeWidth="12"
                strokeDasharray={`${Math.max(len - 2, 0)} ${c}`} strokeDashoffset={-offset} />
            );
            offset += len;
            return el;
          })}
        </g>
      </svg>
      <ul className="space-y-1.5 text-sm">
        {rows.map((row, i) => (
          <li key={row.label} className="flex items-center gap-2 text-slate-300">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: colors[i % colors.length] }} />
            {row.label}
            <span className="ml-auto pl-4 tabular-nums text-slate-400">{Math.round((row.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Elapsed({ since }: { since: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);
  const mins = Math.max(0, Math.floor((now - new Date(since).getTime()) / 60000));
  return <span className="tabular-nums">{mins} min running</span>;
}

/* ---------- Main component ---------- */
export default function DashboardOverview({ orgName = "Your organization" }: { orgName?: string }) {
  const [range, setRange] = useState<Range>("7d");
  const [branch, setBranch] = useState("all");
  const [paused, setPaused] = useState(false);
  const { data, live, updatedAt, refresh } = useOverview(range, branch, paused);
  const pct = Math.round((data.onSite.value / Math.max(data.onSite.capacity, 1)) * 100);
  const setupPct = Math.round((data.setup.done / Math.max(data.setup.total, 1)) * 100);

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {data.emergency && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-rose-500/30 bg-rose-950/50 px-4 py-3">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full rounded-full bg-rose-500 opacity-75 motion-safe:animate-ping" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-500" />
          </span>
          <AlertTriangle className="h-4 w-4 text-rose-400" aria-hidden="true" />
          <span className="font-semibold text-white">Active emergency: {data.emergency.title}</span>
          <span className="text-sm text-rose-200/80"><Elapsed since={data.emergency.startedAt} /></span>
          <Link href="/muster" className="ml-auto rounded-lg bg-rose-500 px-3 py-1.5 text-sm font-semibold text-white hover:bg-rose-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
            Open roll-call
          </Link>
        </div>
      )}

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">Workplace overview</h1>
          <p className="mt-1 text-slate-400">
            {orgName}. {live ? "Live data." : "Showing sample data until the overview API is connected."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs text-slate-500">
            {updatedAt ? `Updated ${updatedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "Not updated yet"}
          </span>
          <select aria-label="Date range" value={range} onChange={(e) => setRange(e.target.value as Range)}
            className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-slate-200">
            <option value="today">Today</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
          </select>
          <select aria-label="Branch" value={branch} onChange={(e) => setBranch(e.target.value)}
            className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-slate-200">
            <option value="all">All branches</option>
          </select>
          <button onClick={() => setPaused((p) => !p)} aria-pressed={paused}
            className="flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-sm text-slate-200 hover:bg-white/5">
            {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            {paused ? "Resume refresh" : "Pause refresh"}
          </button>
          <button onClick={refresh} aria-label="Refresh now" className="rounded-lg border border-white/10 p-2 text-slate-200 hover:bg-white/5">
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </header>

      {data.setup.done < data.setup.total && (
        <details open={setupPct < 50} className={`${card} group`}>
          <summary className="flex cursor-pointer list-none items-center gap-4 px-5 py-4">
            <div className="flex-1">
              <p className="font-semibold text-white">Finish setting up your workplace</p>
              <div className="mt-2 h-1.5 w-full max-w-md overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-indigo-500" style={{ width: `${setupPct}%` }} />
              </div>
            </div>
            <span className="text-sm tabular-nums text-slate-300">{data.setup.done} of {data.setup.total} done</span>
            <ChevronDown className="h-4 w-4 text-slate-400 transition-transform group-open:rotate-180" />
          </summary>
          <ul className="grid gap-2 border-t border-white/10 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.setup.items.filter((i) => !i.done).map((i) => (
              <li key={i.label}>
                <Link href={i.href} className="block rounded-lg border border-white/10 px-3 py-2.5 text-sm text-slate-200 hover:border-indigo-400/50 hover:bg-white/5">
                  {i.label}
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}

      <section className="grid gap-6 lg:grid-cols-12">
        <div className={`${card} p-6 lg:col-span-5`}>
          <p className="text-sm text-slate-400">People on site right now</p>
          <div className="mt-2 flex items-end gap-3">
            <span className="text-7xl font-bold leading-none tracking-tight text-white tabular-nums">{data.onSite.value}</span>
            <span className="pb-2 text-slate-400 tabular-nums">of {data.onSite.capacity} capacity</span>
          </div>
          <div className="mt-5 h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Occupancy">
            <div className={`h-full rounded-full ${pct > 85 ? "bg-rose-500" : pct > 65 ? "bg-amber-400" : "bg-emerald-400"}`} style={{ width: `${Math.min(pct, 100)}%` }} />
          </div>
          <ul className="mt-5 grid grid-cols-3 gap-3">
            {data.onSite.byFloor.map((f) => (
              <li key={f.label} className="rounded-lg bg-white/[0.04] px-3 py-2">
                <p className="text-xs text-slate-400">{f.label}</p>
                <p className="text-lg font-semibold text-white tabular-nums">{f.value}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className={`${card} lg:col-span-7`}>
          <h2 className="px-6 pt-5 text-lg font-semibold text-white">Needs your attention</h2>
          <ul className="mt-2 divide-y divide-white/10">
            {data.attention.map((a) => (
              <li key={a.label}>
                <Link href={a.href} className="flex items-center gap-4 px-6 py-3.5 hover:bg-white/[0.04]">
                  <span className={`h-2.5 w-2.5 rounded-full ${toneDot[a.tone]}`} />
                  <span className="flex-1">
                    <span className="block text-slate-100">{a.label}</span>
                    <span className="block text-xs text-slate-500">{a.hint}</span>
                  </span>
                  <span className="text-2xl font-semibold text-white tabular-nums">{a.count}</span>
                </Link>
              </li>
            ))}
            {data.attention.length === 0 && <li className="px-6 py-8 text-center text-slate-400">Nothing needs attention. You are all caught up.</li>}
          </ul>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        {data.kpis.map((k) => (
          <Link key={k.key} href={k.href} className={`${card} p-4 transition-colors hover:border-indigo-400/40`}>
            <p className="text-sm text-slate-400">{k.label}</p>
            <div className="mt-2 flex items-end justify-between gap-2">
              <span className="text-3xl font-bold text-white tabular-nums">{k.value}{k.suffix}</span>
              <Spark values={k.spark} />
            </div>
            <div className="mt-2"><Delta value={k.delta} /></div>
          </Link>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-12">
        <div className={`${card} p-6 lg:col-span-8`}>
          <h2 className="mb-3 text-lg font-semibold text-white">Visitor traffic</h2>
          <TrafficChart rows={data.traffic} />
        </div>
        <div className={`${card} p-6 lg:col-span-4`}>
          <h2 className="mb-3 text-lg font-semibold text-white">Coming up next</h2>
          <ul className="space-y-2">
            {data.upcoming.map((u) => (
              <li key={u.id}>
                <Link href={u.href} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-white/[0.05]">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-500/20 text-sm font-semibold text-indigo-200">{u.visitor.charAt(0)}</span>
                  <span className="flex-1">
                    <span className="block text-sm text-slate-100">{u.visitor}</span>
                    <span className="block text-xs text-slate-500">Meeting {u.host}</span>
                  </span>
                  <span className="text-sm text-slate-300 tabular-nums">{u.time}</span>
                </Link>
              </li>
            ))}
            {data.upcoming.length === 0 && <li className="py-6 text-center text-sm text-slate-400">No visits scheduled. Pre-register a visitor to see them here.</li>}
          </ul>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-12">
        <div className={`${card} p-6 lg:col-span-8`}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Live activity</h2>
            <Link href="/audit" className="text-sm text-indigo-300 hover:text-indigo-200">View all activity</Link>
          </div>
          <ol className="space-y-3">
            {data.activity.map((a) => (
              <li key={a.id} className="flex items-start gap-3">
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${kindDot[a.kind]}`} />
                <span className="flex-1 text-sm text-slate-200">{a.text}</span>
                <span className="shrink-0 text-xs text-slate-500">{a.ago}</span>
              </li>
            ))}
            {data.activity.length === 0 && <li className="py-6 text-center text-sm text-slate-400">No activity yet today.</li>}
          </ol>
        </div>
        <div className="space-y-6 lg:col-span-4">
          <div className={`${card} p-6`}>
            <h2 className="mb-4 text-lg font-semibold text-white">Visitor types</h2>
            <Mix rows={data.mix} />
          </div>
          <Link href="/feedback" className={`${card} block p-6 hover:border-indigo-400/40`}>
            <h2 className="text-lg font-semibold text-white">Visitor satisfaction</h2>
            {data.nps ? (
              <p className="mt-2 flex items-end gap-3">
                <span className="text-4xl font-bold text-white tabular-nums">{data.nps.score}</span>
                <span className="pb-1 text-sm text-slate-400">NPS from {data.nps.responses} responses</span>
              </p>
            ) : (
              <p className="mt-2 text-sm text-slate-400">No feedback yet. Share your feedback QR at the front desk.</p>
            )}
          </Link>
        </div>
      </section>
    </div>
  );
}

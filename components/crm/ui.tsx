import Link from "next/link";
import type { ReactNode } from "react";

export const btn = {
  primary:
    "inline-flex items-center justify-center gap-2 rounded-lg bg-violet-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed",
  secondary:
    "inline-flex items-center justify-center gap-2 rounded-lg border border-violet-200 bg-white px-3.5 py-2 text-sm font-medium text-violet-700 hover:bg-violet-50 disabled:opacity-50",
  ghost: "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm text-slate-600 hover:bg-violet-50 hover:text-violet-700",
  danger:
    "inline-flex items-center justify-center gap-2 rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50",
};

export const input =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100";
export const label = "mb-1 block text-xs font-medium text-slate-600";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, action, children, className = "" }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-violet-100 bg-white p-5 shadow-[0_1px_2px_rgba(76,29,149,0.04)] ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-sm font-semibold text-slate-800">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** KPI tile. `value === null` means the source isn't connected — never shown as 0. */
export function Kpi({ label, value, hint, delta, href }: { label: string; value: string | number | null; hint?: string; delta?: number | null; href?: string }) {
  const body = (
    <div className="rounded-2xl border border-violet-100 bg-gradient-to-b from-white to-violet-50/40 p-4">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      {value === null ? (
        <div className="mt-2 text-sm font-medium text-slate-400">Not connected</div>
      ) : (
        <div className="mt-1.5 text-2xl font-semibold tabular-nums text-slate-900">{typeof value === "number" ? value.toLocaleString() : value}</div>
      )}
      <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
        {delta != null && value !== null && (
          <span className={delta >= 0 ? "text-emerald-700" : "text-rose-700"}>
            {delta >= 0 ? "▲" : "▼"} {Math.abs(delta).toFixed(0)}%
          </span>
        )}
        {hint && <span>{hint}</span>}
      </div>
    </div>
  );
  return href ? <Link href={href} className="block hover:opacity-90">{body}</Link> : body;
}

const STATUS: Record<string, string> = {
  PUBLISHED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  CONNECTED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  SUCCEEDED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  ACTIVE: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  running: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  APPROVED: "bg-sky-50 text-sky-700 ring-sky-200",
  SCHEDULED: "bg-sky-50 text-sky-700 ring-sky-200",
  RUNNING: "bg-violet-50 text-violet-700 ring-violet-200",
  RESEARCHING: "bg-violet-50 text-violet-700 ring-violet-200",
  PUBLISHING: "bg-violet-50 text-violet-700 ring-violet-200",
  QUEUED: "bg-slate-50 text-slate-600 ring-slate-200",
  DRAFT: "bg-slate-50 text-slate-600 ring-slate-200",
  SUGGESTED: "bg-slate-50 text-slate-600 ring-slate-200",
  NOT_CONFIGURED: "bg-slate-50 text-slate-500 ring-slate-200",
  stopped: "bg-slate-50 text-slate-600 ring-slate-200",
  PENDING_APPROVAL: "bg-amber-50 text-amber-800 ring-amber-200",
  paused: "bg-amber-50 text-amber-800 ring-amber-200",
  PAUSED: "bg-amber-50 text-amber-800 ring-amber-200",
  SKIPPED: "bg-amber-50 text-amber-800 ring-amber-200",
  warning: "bg-amber-50 text-amber-800 ring-amber-200",
  FAILED: "bg-rose-50 text-rose-700 ring-rose-200",
  ERROR: "bg-rose-50 text-rose-700 ring-rose-200",
  REJECTED: "bg-rose-50 text-rose-700 ring-rose-200",
  critical: "bg-rose-50 text-rose-700 ring-rose-200",
  notice: "bg-slate-50 text-slate-600 ring-slate-200",
};

export function Badge({ status, children }: { status: string; children?: ReactNode }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${STATUS[status] ?? "bg-slate-50 text-slate-600 ring-slate-200"}`}>
      {children ?? status.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase())}
    </span>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-violet-200 bg-violet-50/30 px-6 py-10 text-center">
      <div className="text-sm font-medium text-slate-700">{title}</div>
      {children && <div className="mx-auto mt-1 max-w-md text-sm text-slate-500">{children}</div>}
    </div>
  );
}

export function Score({ value }: { value: number | null | undefined }) {
  if (value == null) return <span className="text-slate-400">—</span>;
  const c = value >= 80 ? "text-emerald-700" : value >= 60 ? "text-amber-700" : "text-rose-700";
  return <span className={`font-semibold tabular-nums ${c}`}>{value}</span>;
}

export const th = "px-3 py-2 text-left text-xs font-medium text-slate-500";
export const td = "px-3 py-2.5 text-sm text-slate-700";

export function Tabs({ tabs, active }: { tabs: { href: string; label: string; count?: number }[]; active: string }) {
  return (
    <div className="mb-5 flex flex-wrap gap-1 rounded-xl bg-violet-50/60 p-1">
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className={`rounded-lg px-3 py-1.5 text-sm ${active === t.href ? "bg-white font-medium text-violet-700 shadow-sm" : "text-slate-600 hover:text-violet-700"}`}
        >
          {t.label}
          {t.count != null && <span className="ml-1.5 text-xs text-slate-400">{t.count}</span>}
        </Link>
      ))}
    </div>
  );
}

export function timeAgo(d: Date | null | undefined) {
  if (!d) return "—";
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 0) return `in ${Math.round(-s / 60)}m`;
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
}

export const fmtDate = (d: Date | null | undefined) =>
  d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";

import Link from "next/link";
import { db } from "@/lib/crm/db";
import { dateSeries, searchTotals } from "@/lib/crm/metrics";
import { LineChart, RankList } from "@/components/crm/charts";
import { Card, PageHeader, btn, input, label, td, th } from "@/components/crm/ui";

const DAY = 86400_000;
const parse = (s: string | undefined, fallback: Date) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T00:00:00Z`) : fallback);
const iso = (d: Date) => d.toISOString().slice(0, 10);

export default async function Reports({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; site?: string; group?: string }> }) {
  const sp = await searchParams;
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const to = parse(sp.to, today);
  const from = parse(sp.from, new Date(to.getTime() - 28 * DAY));
  const group = sp.group === "week" || sp.group === "month" ? sp.group : "day";
  const sites = await db.website.findMany({ select: { id: true, domain: true }, orderBy: { name: "asc" } });
  const siteId = sites.find((s) => s.id === sp.site)?.id;
  const site = siteId ? { websiteId: siteId } : {};
  const w = { ...site, date: { gte: from, lt: to } };

  const [totals, daily, published, leads, countries, channels, ai, pages] = await Promise.all([
    searchTotals(siteId, from, to),
    db.analyticsDaily.groupBy({ by: ["date"], where: { ...w, source: "gsc", dimension: "site" }, _sum: { clicks: true, impressions: true }, orderBy: { date: "asc" } }),
    db.article.findMany({ where: { ...site, status: "PUBLISHED", publishedAt: { gte: from, lt: to } }, select: { id: true, title: true, publishedUrl: true, publishedAt: true, website: { select: { domain: true } } } }),
    db.lead.groupBy({ by: ["source"], where: { ...site, createdAt: { gte: from, lt: to } }, _count: true }),
    db.analyticsDaily.groupBy({ by: ["key"], where: { ...w, source: "gsc", dimension: "country" }, _sum: { clicks: true }, orderBy: { _sum: { clicks: "desc" } }, take: 10 }),
    db.analyticsDaily.groupBy({ by: ["key"], where: { ...w, source: "ga4", dimension: "channel" }, _sum: { sessions: true }, orderBy: { _sum: { sessions: "desc" } }, take: 10 }),
    db.analyticsDaily.groupBy({ by: ["key"], where: { ...w, source: "ga4", dimension: "ai_referral" }, _sum: { sessions: true }, orderBy: { _sum: { sessions: "desc" } } }),
    db.analyticsDaily.groupBy({ by: ["key"], where: { ...w, source: "gsc", dimension: "page" }, _sum: { clicks: true, impressions: true }, _avg: { position: true }, orderBy: { _sum: { clicks: "desc" } }, take: 25 }),
  ]);

  // Group daily rows into day/week/month buckets.
  const bucket = (d: Date) => (group === "month" ? iso(d).slice(0, 7) : group === "week" ? iso(new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * DAY)) : iso(d));
  const buckets = new Map<string, { clicks: number; impressions: number }>();
  for (const r of daily) {
    const k = bucket(r.date);
    const b = buckets.get(k) ?? { clicks: 0, impressions: 0 };
    b.clicks += r._sum.clicks ?? 0;
    b.impressions += r._sum.impressions ?? 0;
    buckets.set(k, b);
  }
  const dmap = new Map(daily.map((r) => [iso(r.date), r._sum.clicks ?? 0]));

  // 30/60/90-day progress vs the first 28 days of data we have (the baseline).
  const first = await db.analyticsDaily.findFirst({ where: { ...site, source: "gsc", dimension: "site" }, orderBy: { date: "asc" }, select: { date: true } });
  const baseline = first ? await searchTotals(siteId, first.date, new Date(first.date.getTime() + 28 * DAY)) : null;
  const windows = await Promise.all(
    [30, 60, 90].map(async (n) => {
      const t = await searchTotals(siteId, new Date(today.getTime() - n * DAY), today);
      const pub = await db.article.count({ where: { ...site, status: "PUBLISHED", publishedAt: { gte: new Date(today.getTime() - n * DAY) } } });
      const ld = await db.lead.count({ where: { ...site, createdAt: { gte: new Date(today.getTime() - n * DAY) } } });
      return { n, t, pub, ld, perDayClicks: t.clicks == null ? null : t.clicks / n };
    }),
  );
  const basePerDay = baseline?.clicks != null ? baseline.clicks / 28 : null;
  const exportQs = (type: string) => `/api/crm/export?${new URLSearchParams({ type, from: iso(from), to: iso(to), ...(siteId ? { site: siteId } : {}) })}`;
  const preset = (days: number) => `/crm/reports?${new URLSearchParams({ from: iso(new Date(today.getTime() - days * DAY)), to: iso(today), group, ...(siteId ? { site: siteId } : {}) })}`;

  return (
    <>
      <PageHeader title="Analytics & reports" subtitle={`${iso(from)} → ${iso(to)}${siteId ? ` · ${sites.find((s) => s.id === siteId)?.domain}` : " · all websites"}`} />
      <form className="mb-6 flex flex-wrap items-end gap-3">
        <div className="flex gap-1">{[7, 28, 90, 365].map((n) => <Link key={n} href={preset(n)} className={btn.ghost}>{n === 365 ? "12m" : `${n}d`}</Link>)}</div>
        <div><label className={label}>From</label><input type="date" name="from" defaultValue={iso(from)} className={input} /></div>
        <div><label className={label}>To</label><input type="date" name="to" defaultValue={iso(to)} className={input} /></div>
        <div><label className={label}>Website</label><select name="site" defaultValue={siteId ?? ""} className={input}><option value="">All</option>{sites.map((s) => <option key={s.id} value={s.id}>{s.domain}</option>)}</select></div>
        <div><label className={label}>Group by</label><select name="group" defaultValue={group} className={input}><option value="day">Day</option><option value="week">Week</option><option value="month">Month</option></select></div>
        <button className={btn.primary}>Apply</button>
      </form>

      <Card title="30 / 60 / 90-day progress vs baseline" className="mb-6">
        {!baseline ? (
          <div className="text-sm text-slate-500">The baseline is captured on the first Search Console sync (90 days of history). Connect Google and run “Sync analytics”.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr><th className={th}>Window</th><th className={`${th} text-right`}>Clicks</th><th className={`${th} text-right`}>Clicks/day</th><th className={`${th} text-right`}>vs baseline</th><th className={`${th} text-right`}>Impressions</th><th className={`${th} text-right`}>Avg. pos.</th><th className={`${th} text-right`}>Published</th><th className={`${th} text-right`}>Leads</th></tr></thead>
              <tbody>
                <tr className="border-t border-violet-50 text-slate-500"><td className={td}>Baseline (first 28d from {iso(first!.date)})</td><td className={`${td} text-right`}>{baseline.clicks}</td><td className={`${td} text-right`}>{basePerDay?.toFixed(1)}</td><td className={td} /><td className={`${td} text-right`}>{baseline.impressions?.toLocaleString()}</td><td className={`${td} text-right`}>{baseline.position?.toFixed(1)}</td><td className={td} /><td className={td} /></tr>
                {windows.map((x) => (
                  <tr key={x.n} className="border-t border-violet-50">
                    <td className={td}>Last {x.n} days</td>
                    <td className={`${td} text-right tabular-nums`}>{x.t.clicks ?? "—"}</td>
                    <td className={`${td} text-right tabular-nums`}>{x.perDayClicks?.toFixed(1) ?? "—"}</td>
                    <td className={`${td} text-right tabular-nums`}>{x.perDayClicks != null && basePerDay ? `${(((x.perDayClicks - basePerDay) / basePerDay) * 100).toFixed(0)}%` : "—"}</td>
                    <td className={`${td} text-right tabular-nums`}>{x.t.impressions?.toLocaleString() ?? "—"}</td>
                    <td className={`${td} text-right tabular-nums`}>{x.t.position?.toFixed(1) ?? "—"}</td>
                    <td className={`${td} text-right tabular-nums`}>{x.pub}</td>
                    <td className={`${td} text-right tabular-nums`}>{x.ld}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        {[
          ["Clicks", totals.clicks],
          ["Impressions", totals.impressions?.toLocaleString() ?? null],
          ["CTR", totals.ctr == null ? null : `${(totals.ctr * 100).toFixed(2)}%`],
          ["Avg. position", totals.position?.toFixed(1) ?? null],
          ["Organic sessions", totals.organicSessions],
          ["Articles published", published.length],
        ].map(([l, v]) => (
          <div key={String(l)} className="rounded-2xl border border-violet-100 p-4"><div className="text-xs text-slate-500">{l}</div><div className="mt-1 text-xl font-semibold tabular-nums">{v ?? <span className="text-sm text-slate-400">Not connected</span>}</div></div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card title="Search clicks per day" className="lg:col-span-2" action={<a href={exportQs("daily")} className="text-xs text-violet-700">Export CSV</a>}>
          <LineChart data={dateSeries(from, to).map((x) => ({ x, y: totals.clicks == null ? null : (dmap.get(x) ?? 0) }))} />
        </Card>
        <Card title={`Clicks by ${group}`}>
          <div className="max-h-64 overflow-auto"><table className="w-full"><tbody>{[...buckets].map(([k, v]) => <tr key={k} className="border-t border-violet-50"><td className={`${td} text-xs`}>{k}</td><td className={`${td} text-right tabular-nums`}>{v.clicks}</td><td className={`${td} text-right text-xs tabular-nums text-slate-500`}>{v.impressions.toLocaleString()}</td></tr>)}</tbody></table></div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-4">
        <Card title="Geography (clicks)"><RankList rows={countries.map((c) => ({ label: c.key, value: c._sum.clicks ?? 0 }))} empty="No data" /></Card>
        <Card title="Referral channels (sessions)"><RankList rows={channels.map((c) => ({ label: c.key, value: c._sum.sessions ?? 0 }))} empty="Connect GA4" /></Card>
        <Card title="AI search referrals"><RankList rows={ai.map((c) => ({ label: c.key, value: c._sum.sessions ?? 0 }))} empty="None recorded (needs GA4)" /></Card>
        <Card title="Leads by source"><RankList rows={leads.map((l) => ({ label: l.source, value: l._count }))} empty="No leads" /></Card>
      </div>

      <Card title="Page performance" className="mt-6" action={<a href={exportQs("pages")} className="text-xs text-violet-700">Export CSV</a>}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className={th}>Page</th><th className={`${th} text-right`}>Clicks</th><th className={`${th} text-right`}>Impr.</th><th className={`${th} text-right`}>CTR</th><th className={`${th} text-right`}>Pos.</th></tr></thead>
            <tbody>
              {pages.map((p) => (
                <tr key={p.key} className="border-t border-violet-50">
                  <td className={`${td} max-w-md truncate text-xs`}>{p.key}</td>
                  <td className={`${td} text-right tabular-nums`}>{p._sum.clicks}</td>
                  <td className={`${td} text-right tabular-nums`}>{p._sum.impressions?.toLocaleString()}</td>
                  <td className={`${td} text-right tabular-nums`}>{p._sum.impressions ? `${(((p._sum.clicks ?? 0) / p._sum.impressions) * 100).toFixed(1)}%` : "—"}</td>
                  <td className={`${td} text-right tabular-nums`}>{p._avg.position?.toFixed(1)}</td>
                </tr>
              ))}
              {pages.length === 0 && <tr><td className={td} colSpan={5}>No page data for this range.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Content publishing" className="mt-6" action={<span className="flex gap-3"><a href={exportQs("articles")} className="text-xs text-violet-700">Articles CSV</a><a href={exportQs("keywords")} className="text-xs text-violet-700">Keywords CSV</a><a href={exportQs("leads")} className="text-xs text-violet-700">Leads CSV</a></span>}>
        <ul className="space-y-1 text-sm">
          {published.map((a) => <li key={a.id}><Link href={`/crm/content/${a.id}`} className="text-slate-800 hover:text-violet-700">{a.title}</Link> <span className="text-xs text-slate-400">{a.website.domain} · {a.publishedAt && iso(a.publishedAt)}</span></li>)}
          {published.length === 0 && <li className="text-slate-400">Nothing published in this range.</li>}
        </ul>
      </Card>
    </>
  );
}

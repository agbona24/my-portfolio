import Link from "next/link";
import { db } from "@/lib/crm/db";
import { getSettings, zonedNow } from "@/lib/crm/settings";
import { breakdown, dashboard } from "@/lib/crm/metrics";
import { agentName } from "@/lib/crm/agents/registry";
import { Badge, Card, Kpi, PageHeader, Tabs, timeAgo, th, td } from "@/components/crm/ui";
import { BarChart, LineChart, RankList } from "@/components/crm/charts";

export default async function CommandCentre({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const days = [7, 28, 90].includes(Number((await searchParams).days)) ? Number((await searchParams).days) : 28;
  const [d, b, settings, logs, running, queued, sites, pending, failedJobs, critical, brokenIntegrations] = await Promise.all([
    dashboard(days),
    breakdown(days),
    getSettings(),
    db.agentLog.findMany({ orderBy: { createdAt: "desc" }, take: 14, include: { website: { select: { domain: true } } } }),
    db.job.findMany({ where: { status: "RUNNING" }, orderBy: { lockedAt: "desc" }, take: 5 }),
    db.job.count({ where: { status: "QUEUED" } }),
    db.website.findMany({ orderBy: { name: "asc" } }),
    db.article.count({ where: { status: "PENDING_APPROVAL" } }),
    db.job.findMany({ where: { status: "FAILED", finishedAt: { gte: new Date(Date.now() - 48 * 3600_000) } }, orderBy: { finishedAt: "desc" }, take: 5 }),
    db.auditIssue.groupBy({ by: ["websiteId"], where: { status: "OPEN", severity: "critical" }, _count: true }),
    db.integration.findMany({ where: { status: "ERROR" }, select: { provider: true, lastError: true } }),
  ]);

  const perSite = await Promise.all(
    sites.map(async (s) => {
      const sd = await dashboard(days, s.id);
      return { s, sd, critical: critical.find((c) => c.websiteId === s.id)?._count ?? 0 };
    }),
  );
  const topArticles = await db.article.findMany({ where: { status: "PUBLISHED" }, orderBy: { publishedAt: "desc" }, take: 50, select: { id: true, title: true, publishedUrl: true, website: { select: { domain: true } } } });
  const pageClicks = new Map(b.pages.map((p) => [p.url.replace(/\/$/, ""), p]));
  const ranked = topArticles
    .map((a) => ({ a, perf: a.publishedUrl ? pageClicks.get(a.publishedUrl.replace(/\/$/, "")) : undefined }))
    .filter((x) => x.perf)
    .sort((x, y) => (y.perf!.clicks ?? 0) - (x.perf!.clicks ?? 0))
    .slice(0, 6);

  const { time } = zonedNow(settings.timezone);
  const active = sites.filter((s) => s.status === "ACTIVE" && s.articlesPerDay > 0);
  const nextSlots = settings.schedule
    .filter((slot) => slot.time > time)
    .flatMap((slot, i) => active.filter((s) => settings.schedule.indexOf(slot) < s.articlesPerDay).map((s) => ({ slot, s, i })))
    .slice(0, 5);

  const k = d.kpis;
  const alerts = [
    ...(pending ? [{ level: "warning", text: `${pending} article${pending > 1 ? "s" : ""} waiting for approval`, href: "/crm/content?status=PENDING_APPROVAL" }] : []),
    ...failedJobs.map((j) => ({ level: "critical", text: `${j.type} failed: ${j.lastError?.slice(0, 90)}`, href: "/crm/agents" })),
    ...critical.map((c) => ({ level: "critical", text: `${c._count} critical SEO issue(s) on ${sites.find((s) => s.id === c.websiteId)?.domain}`, href: "/crm/audit" })),
    ...brokenIntegrations.map((i) => ({ level: "critical", text: `${i.provider} integration error: ${i.lastError?.slice(0, 80)}`, href: "/crm/integrations" })),
  ];

  return (
    <>
      <PageHeader
        title="Command Centre"
        subtitle={`Agent is ${settings.agentState}. ${running.length ? `${running.length} task(s) running, ` : ""}${queued} queued.`}
        actions={<Tabs active={`/crm?days=${days}`} tabs={[7, 28, 90].map((n) => ({ href: `/crm?days=${n}`, label: `${n}d` }))} />}
      />

      {sites.length === 0 && (
        <Card className="mb-6">
          <div className="text-sm text-slate-600">
            Start here: <Link className="text-violet-700 underline" href="/crm/integrations">connect Anthropic</Link>, then{" "}
            <Link className="text-violet-700 underline" href="/crm/websites/new">add your first website</Link> and fill the{" "}
            <Link className="text-violet-700 underline" href="/crm/knowledge">knowledge base</Link>.
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Organic visitors" value={k.organicVisitors.value} delta={k.organicVisitors.delta} hint="GA4 organic sessions" />
        <Kpi label="Search clicks" value={k.clicks.value} delta={k.clicks.delta} hint="Search Console" />
        <Kpi label="Impressions" value={k.impressions.value} delta={k.impressions.delta} hint="Search Console" />
        <Kpi label="Avg. position" value={k.position.value == null ? null : k.position.value.toFixed(1)} delta={k.position.delta} hint="lower is better" />
        <Kpi label="Articles published" value={k.published.value} delta={k.published.delta} hint={`last ${days} days`} href="/crm/content?status=PUBLISHED" />
        <Kpi label="Pages in search" value={k.pagesInSearch.value} delta={k.pagesInSearch.delta} hint="pages with impressions" />
        <Kpi label="Referring domains" value={k.referringDomains.value} hint="needs a backlink provider" />
        <Kpi label="Leads" value={k.leads.value} delta={k.leads.delta} hint={k.leads.value == null ? "no lead intake yet" : `last ${days} days`} href="/crm/leads" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card title="Search clicks per day" className="lg:col-span-2">
          <LineChart data={d.series.clicks} empty="Connect Search Console and set the property on each website" />
        </Card>
        <Card title="Live agent activity" action={<Link href="/crm/agents" className="text-xs text-violet-700">All runs →</Link>}>
          {running.length > 0 && (
            <ul className="mb-3 space-y-1.5">
              {running.map((j) => (
                <li key={j.id} className="flex items-center gap-2 text-sm text-violet-800">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-violet-500" /> {j.type} <span className="text-xs text-slate-400">{timeAgo(j.lockedAt)}</span>
                </li>
              ))}
            </ul>
          )}
          <ul className="max-h-72 space-y-2.5 overflow-y-auto">
            {logs.length === 0 && <li className="text-sm text-slate-400">No activity yet. Start the agent in Agent Control.</li>}
            {logs.map((l) => (
              <li key={l.id} className="text-sm">
                <div className={l.level === "error" ? "text-rose-700" : l.level === "warn" ? "text-amber-800" : "text-slate-700"}>{l.message}</div>
                <div className="text-[11px] text-slate-400">
                  {agentName(l.agent)}
                  {l.website ? ` · ${l.website.domain}` : ""} · {timeAgo(l.createdAt)}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card title="Impressions per day">
          <LineChart data={d.series.impressions} height={150} empty="No Search Console data" />
        </Card>
        <Card title="Organic sessions per day">
          <LineChart data={d.series.organic} height={150} empty="Connect GA4 and set the property ID" />
        </Card>
        <Card title="Articles published per day">
          <BarChart data={d.series.published} height={150} />
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card title="Needs attention">
          {alerts.length === 0 ? (
            <div className="text-sm text-slate-400">Nothing needs attention.</div>
          ) : (
            <ul className="space-y-2">
              {alerts.slice(0, 8).map((a, i) => (
                <li key={i}>
                  <Link href={a.href} className="flex items-start gap-2 text-sm text-slate-700 hover:text-violet-700">
                    <Badge status={a.level}>{a.level === "critical" ? "Critical" : "Review"}</Badge>
                    <span>{a.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Up next">
          {settings.agentState !== "running" ? (
            <div className="text-sm text-slate-500">The agent is {settings.agentState}; nothing is scheduled to run.</div>
          ) : nextSlots.length === 0 ? (
            <div className="text-sm text-slate-500">No more publishing slots today{active.length ? "" : " (no active websites with articles/day > 0)"}.</div>
          ) : (
            <ul className="space-y-2">
              {nextSlots.map(({ slot, s }) => (
                <li key={`${s.id}${slot.time}`} className="text-sm">
                  <span className="font-medium tabular-nums text-slate-900">{slot.time}</span> <span className="text-slate-600">{slot.theme}</span>
                  <div className="text-xs text-slate-400">{s.domain}</div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Traffic by country (clicks)">
          <RankList rows={b.countries} empty="No Search Console data" />
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Top-performing articles" action={<span className="text-xs text-slate-400">clicks, last {days}d</span>}>
          {ranked.length === 0 ? (
            <div className="text-sm text-slate-400">No published articles with search data yet.</div>
          ) : (
            <table className="w-full">
              <tbody>
                {ranked.map(({ a, perf }) => (
                  <tr key={a.id} className="border-b border-violet-50 last:border-0">
                    <td className={td}>
                      <Link href={`/crm/content/${a.id}`} className="hover:text-violet-700">{a.title}</Link>
                      <div className="text-xs text-slate-400">{a.website.domain}</div>
                    </td>
                    <td className={`${td} text-right tabular-nums`}>{perf!.clicks.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <Card title="Top search queries" action={<Link href="/crm/keywords" className="text-xs text-violet-700">All keywords →</Link>}>
          {b.queries.length === 0 ? (
            <div className="text-sm text-slate-400">No query data yet.</div>
          ) : (
            <table className="w-full">
              <thead>
                <tr>
                  <th className={th}>Query</th>
                  <th className={`${th} text-right`}>Clicks</th>
                  <th className={`${th} text-right`}>Pos.</th>
                </tr>
              </thead>
              <tbody>
                {b.queries.slice(0, 8).map((q) => (
                  <tr key={q.keyword} className="border-t border-violet-50">
                    <td className={td}>{q.keyword}</td>
                    <td className={`${td} text-right tabular-nums`}>{q.clicks}</td>
                    <td className={`${td} text-right tabular-nums`}>{q.position?.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card title="Website comparison" className="lg:col-span-2">
          {perSite.length === 0 ? (
            <div className="text-sm text-slate-400">No websites yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className={th}>Website</th>
                    <th className={`${th} text-right`}>Clicks</th>
                    <th className={`${th} text-right`}>Impr.</th>
                    <th className={`${th} text-right`}>Published</th>
                    <th className={`${th} text-right`}>Leads</th>
                    <th className={`${th} text-right`}>Critical issues</th>
                  </tr>
                </thead>
                <tbody>
                  {perSite.map(({ s, sd, critical }) => (
                    <tr key={s.id} className="border-t border-violet-50">
                      <td className={td}>
                        <Link href={`/crm/websites/${s.id}`} className="font-medium hover:text-violet-700">{s.name}</Link> <Badge status={s.status} />
                      </td>
                      <td className={`${td} text-right tabular-nums`}>{sd.kpis.clicks.value ?? "—"}</td>
                      <td className={`${td} text-right tabular-nums`}>{sd.kpis.impressions.value?.toLocaleString() ?? "—"}</td>
                      <td className={`${td} text-right tabular-nums`}>{sd.kpis.published.value}</td>
                      <td className={`${td} text-right tabular-nums`}>{sd.kpis.leads.value ?? "—"}</td>
                      <td className={`${td} text-right tabular-nums`}>{critical}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        <Card title="Sessions by channel">
          <RankList rows={b.channels} empty="Connect GA4" />
          {b.aiReferrals.length > 0 && (
            <>
              <div className="mb-2 mt-5 text-xs font-medium text-slate-500">AI assistant referrals</div>
              <RankList rows={b.aiReferrals} />
            </>
          )}
        </Card>
      </div>
    </>
  );
}

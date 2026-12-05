import Link from "next/link";
import { db } from "@/lib/crm/db";
import { RankList } from "@/components/crm/charts";
import { Badge, Card, Empty, PageHeader, fmtDate, td, th } from "@/components/crm/ui";

export default async function Leads() {
  const since = new Date(Date.now() - 90 * 86400_000);
  const [leads, bySource, byArticle, bySite, sessions] = await Promise.all([
    db.lead.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { website: { select: { domain: true } }, article: { select: { id: true, title: true } } } }),
    db.lead.groupBy({ by: ["source"], where: { createdAt: { gte: since } }, _count: true }),
    db.lead.groupBy({ by: ["articleId"], where: { createdAt: { gte: since }, articleId: { not: null } }, _count: true, orderBy: { _count: { articleId: "desc" } }, take: 8 }),
    db.lead.groupBy({ by: ["websiteId"], where: { createdAt: { gte: since } }, _count: true }),
    db.analyticsDaily.aggregate({ where: { source: "ga4", dimension: "channel", key: "Organic Search", date: { gte: since } }, _sum: { sessions: true } }),
  ]);
  const articles = await db.article.findMany({ where: { id: { in: byArticle.map((b) => b.articleId!) } }, select: { id: true, title: true } });
  const sites = await db.website.findMany({ select: { id: true, domain: true } });
  const organicLeads = bySource.find((s) => s.source === "organic")?._count ?? 0;
  const organicSessions = sessions._sum.sessions;

  return (
    <>
      <PageHeader title="Leads & conversions" subtitle="Enquiries posted to /api/crm/leads by your websites, attributed to source, landing page and article." />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-2xl border border-violet-100 p-4"><div className="text-xs text-slate-500">Leads (90d)</div><div className="mt-1 text-2xl font-semibold">{bySource.reduce((n, s) => n + s._count, 0)}</div></div>
        <div className="rounded-2xl border border-violet-100 p-4"><div className="text-xs text-slate-500">From organic search</div><div className="mt-1 text-2xl font-semibold">{organicLeads}</div></div>
        <div className="rounded-2xl border border-violet-100 p-4"><div className="text-xs text-slate-500">From AI assistants</div><div className="mt-1 text-2xl font-semibold">{bySource.find((s) => s.source === "ai")?._count ?? 0}</div></div>
        <div className="rounded-2xl border border-violet-100 p-4"><div className="text-xs text-slate-500">Organic conversion rate</div><div className="mt-1 text-2xl font-semibold">{organicSessions ? `${((organicLeads / organicSessions) * 100).toFixed(2)}%` : <span className="text-sm font-medium text-slate-400">Needs GA4</span>}</div></div>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="By source"><RankList rows={bySource.map((s) => ({ label: s.source, value: s._count }))} empty="No leads yet" /></Card>
        <Card title="Articles generating enquiries"><RankList rows={byArticle.map((b) => ({ label: articles.find((a) => a.id === b.articleId)?.title ?? "—", value: b._count }))} empty="No article-attributed leads yet" /></Card>
        <Card title="By website"><RankList rows={bySite.map((b) => ({ label: sites.find((s) => s.id === b.websiteId)?.domain ?? "unknown", value: b._count }))} empty="No leads yet" /></Card>
      </div>
      <Card title="Recent enquiries" className="mt-6">
        {leads.length === 0 ? (
          <Empty title="No leads received yet">
            Have each site’s contact form also POST to <code className="text-violet-700">/api/crm/leads</code> with domain, name, email, message, landingPage, referrer and utm. The portfolio contact form does this already.
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr><th className={th}>When</th><th className={th}>Who</th><th className={th}>Type</th><th className={th}>Source</th><th className={th}>Landing page / article</th></tr></thead>
              <tbody>
                {leads.map((l) => (
                  <tr key={l.id} className="border-t border-violet-50 align-top">
                    <td className={`${td} whitespace-nowrap text-xs`}>{fmtDate(l.createdAt)}</td>
                    <td className={td}>{l.name ?? "—"}<div className="text-xs text-slate-500">{l.email}</div>{l.message && <div className="mt-1 line-clamp-2 max-w-sm text-xs text-slate-500">{l.message}</div>}</td>
                    <td className={td}><Badge status="DRAFT">{l.type}</Badge></td>
                    <td className={td}><Badge status={l.source === "organic" || l.source === "ai" ? "CONNECTED" : "DRAFT"}>{l.source}</Badge>{l.utm && <div className="text-[10px] text-slate-400">{Object.values(l.utm as Record<string, string>).join(" · ")}</div>}</td>
                    <td className={`${td} text-xs`}>
                      <div className="max-w-xs truncate text-slate-500">{l.landingPage}</div>
                      {l.article && <Link href={`/crm/content/${l.article.id}`} className="text-violet-700">{l.article.title}</Link>}
                      <div className="text-slate-400">{l.website?.domain}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}

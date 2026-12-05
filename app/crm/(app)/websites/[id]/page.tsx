import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/crm/db";
import { getUser, can } from "@/lib/crm/auth";
import { breakdown, dashboard } from "@/lib/crm/metrics";
import { deleteWebsite, verifyDomain } from "../../../actions";
import { ActionButton } from "@/components/crm/forms";
import { Badge, Card, Kpi, PageHeader, td, th } from "@/components/crm/ui";
import { LineChart, RankList } from "@/components/crm/charts";
import WebsiteForm from "../WebsiteForm";

export default async function WebsiteDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const w = await db.website.findUnique({ where: { id } });
  if (!w) notFound();
  const user = (await getUser())!;
  const owner = can(user, "OWNER");
  const [d, b, issues, integrations, topOpps, leads] = await Promise.all([
    dashboard(28, w.id),
    breakdown(28, w.id),
    db.auditIssue.groupBy({ by: ["severity"], where: { websiteId: w.id, status: "OPEN" }, _count: true }),
    db.integration.findMany({ where: { OR: [{ websiteId: w.id }, { websiteId: null }] }, select: { provider: true, status: true, websiteId: true } }),
    db.topic.findMany({ where: { websiteId: w.id, status: { in: ["SUGGESTED", "APPROVED"] } }, orderBy: { opportunityScore: "desc" }, take: 5 }),
    db.lead.count({ where: { websiteId: w.id } }),
  ]);
  const sev = (s: string) => issues.find((i) => i.severity === s)?._count ?? 0;
  const health = Math.max(0, 100 - sev("critical") * 10 - sev("warning") * 3 - sev("notice"));
  const pubProvider = { GITHUB_NEXTJS: "github", WORDPRESS: "wordpress", CUSTOM_API: "custom_api", NONE: null }[w.publishTarget];
  const conn = (p: string | null) => (p ? integrations.find((i) => i.provider === p)?.status ?? "NOT_CONFIGURED" : "NOT_CONFIGURED");

  return (
    <>
      <PageHeader
        title={w.name}
        subtitle={`${w.domain} · ${w.category}`}
        actions={
          <>
            <Badge status={w.status} />
            {owner && !w.domainVerified && <ActionButton run={verifyDomain.bind(null, w.id)}>Verify domain</ActionButton>}
            {w.domainVerified && <Badge status="CONNECTED">domain verified</Badge>}
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Search clicks (28d)" value={d.kpis.clicks.value} delta={d.kpis.clicks.delta} />
        <Kpi label="Impressions (28d)" value={d.kpis.impressions.value} delta={d.kpis.impressions.delta} />
        <Kpi label="Published (28d)" value={d.kpis.published.value} />
        <Kpi label="Technical health" value={issues.length || sev("critical") ? health : null} hint={`${sev("critical")} critical · ${sev("warning")} warnings`} href="/crm/audit" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card title="Search clicks per day" className="lg:col-span-2"><LineChart data={d.series.clicks} empty="Set the Search Console property and connect Google" /></Card>
        <Card title="Connections">
          <ul className="space-y-2 text-sm">
            <li className="flex justify-between"><span>Publishing ({w.publishTarget.replace("_", " ").toLowerCase()})</span><Badge status={w.publishTarget === "NONE" ? "NOT_CONFIGURED" : conn(pubProvider)} /></li>
            <li className="flex justify-between"><span>Search Console {w.gscProperty ? "" : "(no property)"}</span><Badge status={w.gscProperty ? conn("google_service_account") : "NOT_CONFIGURED"} /></li>
            <li className="flex justify-between"><span>GA4 {w.ga4PropertyId ? "" : "(no property)"}</span><Badge status={w.ga4PropertyId ? conn("google_service_account") : "NOT_CONFIGURED"} /></li>
            <li className="flex justify-between"><span>Leads received</span><span className="tabular-nums">{leads}</span></li>
          </ul>
          <Link href="/crm/integrations" className="mt-3 inline-block text-xs text-violet-700">Manage integrations →</Link>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card title="Top landing pages (clicks)">
          <RankList rows={b.pages.slice(0, 8).map((p) => ({ label: p.url.replace(/^https?:\/\/[^/]+/, "") || "/", value: p.clicks }))} empty="No page data" />
        </Card>
        <Card title="Keyword rankings">
          {b.queries.length === 0 ? <div className="text-sm text-slate-400">No query data</div> : (
            <table className="w-full"><thead><tr><th className={th}>Query</th><th className={`${th} text-right`}>Pos.</th></tr></thead>
              <tbody>{b.queries.slice(0, 8).map((q) => <tr key={q.keyword} className="border-t border-violet-50"><td className={`${td} text-xs`}>{q.keyword}</td><td className={`${td} text-right tabular-nums`}>{q.position?.toFixed(1)}</td></tr>)}</tbody>
            </table>
          )}
        </Card>
        <Card title="Search opportunities">
          {topOpps.length === 0 ? <div className="text-sm text-slate-400">No open topics.</div> : (
            <ul className="space-y-2 text-sm">{topOpps.map((t) => <li key={t.id}><div className="text-slate-800">{t.title}</div><div className="text-xs text-slate-400">score {t.opportunityScore} · {t.status.toLowerCase()}</div></li>)}</ul>
          )}
        </Card>
      </div>

      <div className="mt-6">
        <Card title="Configuration">
          <fieldset disabled={!owner}><WebsiteForm w={w} /></fieldset>
        </Card>
        {owner && (
          <div className="mt-4">
            <ActionButton variant="danger" confirm={`Delete ${w.domain} and all of its articles, topics and analytics from the command centre? The live website is not touched.`} run={deleteWebsite.bind(null, w.id)}>
              Delete website record
            </ActionButton>
          </div>
        )}
      </div>
    </>
  );
}

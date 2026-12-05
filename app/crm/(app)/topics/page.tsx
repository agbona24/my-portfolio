import type { Prisma, TopicStatus } from "@prisma/client";
import Link from "next/link";
import { db } from "@/lib/crm/db";
import { getUser, can } from "@/lib/crm/auth";
import { setTopicStatus, writeTopicNow } from "../../actions";
import { ActionButton } from "@/components/crm/forms";
import { Badge, Card, Empty, PageHeader, Score, Tabs, td, th } from "@/components/crm/ui";

export default async function Topics({ searchParams }: { searchParams: Promise<{ status?: string; site?: string; view?: string }> }) {
  const sp = await searchParams;
  const status = (["SUGGESTED", "APPROVED", "REJECTED", "USED"].includes(sp.status ?? "") ? sp.status : "SUGGESTED") as TopicStatus;
  const user = (await getUser())!;
  const editor = can(user, "EDITOR");
  const where: Prisma.TopicWhereInput = { status, ...(sp.site ? { websiteId: sp.site } : {}) };
  const [topics, counts, sites, clusters] = await Promise.all([
    db.topic.findMany({ where, orderBy: { opportunityScore: "desc" }, take: 150, include: { website: { select: { domain: true } } } }),
    db.topic.groupBy({ by: ["status"], _count: true, where: sp.site ? { websiteId: sp.site } : {} }),
    db.website.findMany({ select: { id: true, domain: true }, orderBy: { name: "asc" } }),
    db.article.groupBy({ by: ["websiteId", "cluster"], where: { cluster: { not: null }, ...(sp.site ? { websiteId: sp.site } : {}) }, _count: true }),
  ]);
  const qs = (o: Record<string, string | undefined>) => `/crm/topics?${new URLSearchParams(Object.entries({ status, site: sp.site, ...o }).filter(([, v]) => v) as [string, string][])}`;
  const n = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;

  return (
    <>
      <PageHeader title="Topic Intelligence" subtitle="Opportunities found by the trend, keyword and strategy agents. Approve what fits; the scheduler uses approved topics first." />
      <Tabs active={qs({ status })} tabs={["SUGGESTED", "APPROVED", "USED", "REJECTED"].map((s) => ({ href: qs({ status: s }), label: s[0] + s.slice(1).toLowerCase(), count: n(s) }))} />
      <div className="mb-4 flex flex-wrap gap-3 text-sm">
        <Link href={qs({ site: undefined })} className={!sp.site ? "font-medium text-violet-700" : "text-slate-500"}>All sites</Link>
        {sites.map((s) => <Link key={s.id} href={qs({ site: s.id })} className={sp.site === s.id ? "font-medium text-violet-700" : "text-slate-500 hover:text-violet-700"}>{s.domain}</Link>)}
      </div>

      <div className="grid gap-6 lg:grid-cols-4">
        <Card className="lg:col-span-3">
          {topics.length === 0 ? (
            <Empty title="No topics here">Run “Discover topics” in Agent Control, or start the agent — it keeps a backlog topped up.</Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className={th}>Topic</th><th className={th}>Intent · format</th>
                    <th className={`${th} text-right`}>Demand</th><th className={`${th} text-right`}>Relev.</th>
                    <th className={`${th} text-right`}>Business</th><th className={`${th} text-right`}>Winnable</th>
                    <th className={`${th} text-right`}>Score</th><th />
                  </tr>
                </thead>
                <tbody>
                  {topics.map((t) => (
                    <tr key={t.id} className="border-t border-violet-50 align-top">
                      <td className={td}>
                        <div className="font-medium text-slate-900">{t.title}</div>
                        <div className="text-xs text-slate-500">“{t.primaryKeyword}” · {t.website.domain} · {t.cluster}</div>
                        <details className="mt-1">
                          <summary className="cursor-pointer text-xs text-violet-700">Why</summary>
                          <p className="mt-1 text-xs text-slate-600">{t.rationale}</p>
                          {(t.sources as { url: string; title: string }[]).length > 0 && (
                            <ul className="mt-1 space-y-0.5 text-xs">
                              {(t.sources as { url: string; title: string }[]).map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer" className="text-violet-700">{s.title}</a></li>)}
                            </ul>
                          )}
                        </details>
                      </td>
                      <td className={`${td} text-xs`}>{t.intent}<div className="text-slate-400">{t.format}</div></td>
                      <td className={`${td} text-right text-xs tabular-nums`} title={`Source: ${t.demandSource}`}>
                        {t.demandEstimate != null ? t.demandEstimate.toLocaleString() : <span className="text-slate-400">unknown</span>}
                        <div className="text-[10px] text-slate-400">{t.demandSource === "gsc_impressions" ? "GSC impr." : t.demandSource === "unknown" ? "" : t.demandSource}</div>
                      </td>
                      <td className={`${td} text-right tabular-nums`}>{t.relevanceScore}</td>
                      <td className={`${td} text-right tabular-nums`}>{t.businessScore}</td>
                      <td className={`${td} text-right tabular-nums`} title="AI estimate unless a keyword provider is connected">{t.competitionScore}</td>
                      <td className={`${td} text-right`}><Score value={t.opportunityScore} /><div><Badge status={t.priority === "high" ? "ACTIVE" : t.priority === "medium" ? "SCHEDULED" : "DRAFT"}>{t.priority}</Badge></div></td>
                      <td className={`${td} whitespace-nowrap`}>
                        {editor && t.status === "SUGGESTED" && (
                          <>
                            <ActionButton variant="ghost" run={setTopicStatus.bind(null, t.id, "APPROVED")}>Approve</ActionButton>
                            <ActionButton variant="ghost" run={setTopicStatus.bind(null, t.id, "REJECTED")}>Reject</ActionButton>
                          </>
                        )}
                        {editor && t.status === "APPROVED" && (
                          <ActionButton variant="ghost" run={writeTopicNow.bind(null, t.id)}>Write now</ActionButton>
                        )}
                        {editor && t.status === "REJECTED" && <ActionButton variant="ghost" run={setTopicStatus.bind(null, t.id, "SUGGESTED")}>Restore</ActionButton>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        <Card title="Topic clusters">
          {clusters.length === 0 ? (
            <div className="text-sm text-slate-400">Clusters form as articles are written.</div>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {clusters.sort((a, b) => b._count - a._count).map((c) => (
                <li key={`${c.websiteId}${c.cluster}`} className="flex justify-between gap-2">
                  <span className="truncate text-slate-700">{c.cluster}</span>
                  <span className="tabular-nums text-slate-500">{c._count}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-xs text-slate-500">Scores: relevance, business value and winnability are AI estimates; demand is real only when it shows a provider or GSC as its source.</p>
        </Card>
      </div>
    </>
  );
}

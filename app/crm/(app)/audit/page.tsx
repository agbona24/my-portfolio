import Link from "next/link";
import { db } from "@/lib/crm/db";
import { getUser, can } from "@/lib/crm/auth";
import { setIssueStatus } from "../../actions";
import { ActionButton } from "@/components/crm/forms";
import { Badge, Card, Empty, PageHeader, Tabs, fmtDate, td, th } from "@/components/crm/ui";

const GROUPS: Record<string, string[]> = {
  crawl: ["unreachable", "http_error", "sitemap_redirect", "broken_link"],
  metadata: ["missing_title", "long_title", "duplicate_title", "missing_meta_description", "duplicate_meta_description", "missing_h1", "multiple_h1"],
  indexing: ["robots_missing", "robots_blocks_all", "robots_no_sitemap", "sitemap_missing", "noindex_in_sitemap", "missing_canonical", "canonical_mismatch"],
  schema: ["missing_schema", "invalid_schema"],
  linking: ["orphan_page"],
  performance: ["page_speed", "mobile_viewport", "img_missing_alt"],
  content: ["content_opportunity"],
};

export default async function Audit({ searchParams }: { searchParams: Promise<{ site?: string; group?: string; status?: string }> }) {
  const sp = await searchParams;
  const user = (await getUser())!;
  const editor = can(user, "EDITOR");
  const sites = await db.website.findMany({ select: { id: true, domain: true }, orderBy: { name: "asc" } });
  const site = sp.site ?? sites[0]?.id;
  const status = (sp.status === "FIXED" || sp.status === "IGNORED" ? sp.status : "OPEN") as "OPEN" | "FIXED" | "IGNORED";
  const group = sp.group && GROUPS[sp.group] ? sp.group : undefined;
  if (!site) return <><PageHeader title="SEO Audit Centre" /><Empty title="Add a website first" /></>;

  const [issues, counts, lastRun] = await Promise.all([
    db.auditIssue.findMany({ where: { websiteId: site, status, ...(group ? { type: { in: GROUPS[group] } } : {}) }, orderBy: [{ severity: "asc" }, { type: "asc" }], take: 300 }),
    db.auditIssue.groupBy({ by: ["type", "severity"], where: { websiteId: site, status: "OPEN" }, _count: true }),
    db.agentRun.findFirst({ where: { websiteId: site, agent: "technical_seo" }, orderBy: { startedAt: "desc" } }),
  ]);
  const crit = counts.filter((c) => c.severity === "critical").reduce((n, c) => n + c._count, 0);
  const warn = counts.filter((c) => c.severity === "warning").reduce((n, c) => n + c._count, 0);
  const notice = counts.filter((c) => c.severity === "notice").reduce((n, c) => n + c._count, 0);
  const health = lastRun ? Math.max(0, 100 - crit * 10 - warn * 3 - notice) : null;
  const qs = (o: Record<string, string | undefined>) => `/crm/audit?${new URLSearchParams(Object.entries({ site, group, status, ...o }).filter(([, v]) => v) as [string, string][])}`;
  const gc = (g: string) => counts.filter((c) => GROUPS[g].includes(c.type)).reduce((n, c) => n + c._count, 0);
  const order = { critical: 0, warning: 1, notice: 2 } as Record<string, number>;

  return (
    <>
      <PageHeader title="SEO Audit Centre" subtitle={`Last audit ${fmtDate(lastRun?.startedAt)}${lastRun?.summary ? ` — ${lastRun.summary}` : ""}. Run one from Agent Control.`} />
      <div className="mb-4 flex flex-wrap gap-3 text-sm">
        {sites.map((s) => <Link key={s.id} href={`/crm/audit?site=${s.id}`} className={site === s.id ? "font-medium text-violet-700" : "text-slate-500 hover:text-violet-700"}>{s.domain}</Link>)}
      </div>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[["Health score", health ?? "Not audited"], ["Critical", crit], ["Warnings", warn], ["Notices", notice]].map(([l, v]) => (
          <div key={String(l)} className="rounded-2xl border border-violet-100 p-4"><div className="text-xs text-slate-500">{l}</div><div className="mt-1 text-2xl font-semibold tabular-nums">{v}</div></div>
        ))}
      </div>
      <Tabs active={qs({ group })} tabs={[{ href: qs({ group: undefined }), label: "All" }, ...Object.keys(GROUPS).map((g) => ({ href: qs({ group: g }), label: g[0].toUpperCase() + g.slice(1), count: gc(g) }))]} />
      <div className="mb-3 flex gap-3 text-sm">
        {(["OPEN", "FIXED", "IGNORED"] as const).map((s) => <Link key={s} href={qs({ status: s })} className={status === s ? "font-medium text-violet-700" : "text-slate-500"}>{s.toLowerCase()}</Link>)}
      </div>
      <Card>
        {issues.length === 0 ? (
          <Empty title="No issues in this view" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr><th className={th}>Severity</th><th className={th}>Issue</th><th className={th}>Proposed fix</th><th /></tr></thead>
              <tbody>
                {issues.sort((a, b) => order[a.severity] - order[b.severity]).map((i) => (
                  <tr key={i.id} className="border-t border-violet-50 align-top">
                    <td className={td}><Badge status={i.severity} /></td>
                    <td className={td}>
                      <div className="font-medium text-slate-800">{i.type.replace(/_/g, " ")}</div>
                      <a href={i.url} target="_blank" rel="noreferrer" className="break-all text-xs text-violet-700">{i.url}</a>
                      <div className="text-xs text-slate-500">{i.detail}</div>
                    </td>
                    <td className={`${td} max-w-sm text-xs`}>
                      {i.proposedFix}
                      {i.destructive && <div className="mt-1 font-medium text-amber-800">Requires your approval — changes indexing; apply manually.</div>}
                    </td>
                    <td className={`${td} whitespace-nowrap`}>
                      {editor && i.status === "OPEN" && (
                        <>
                          <ActionButton variant="ghost" run={setIssueStatus.bind(null, i.id, "FIXED")}>Mark fixed</ActionButton>
                          <ActionButton variant="ghost" run={setIssueStatus.bind(null, i.id, "IGNORED")}>Ignore</ActionButton>
                        </>
                      )}
                      {editor && i.status !== "OPEN" && <ActionButton variant="ghost" run={setIssueStatus.bind(null, i.id, "OPEN")}>Reopen</ActionButton>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <p className="mt-3 text-xs text-slate-500">The agent proposes fixes but never changes your live sites’ code or settings. “Mark fixed” is confirmed by the next audit.</p>
    </>
  );
}

import Link from "next/link";
import { db } from "@/lib/crm/db";
import { range } from "@/lib/crm/metrics";
import { Card, Empty, PageHeader, Tabs, td, th } from "@/components/crm/ui";

export default async function Keywords({ searchParams }: { searchParams: Promise<{ site?: string; days?: string; q?: string }> }) {
  const sp = await searchParams;
  const days = [7, 28, 90].includes(Number(sp.days)) ? Number(sp.days) : 28;
  const sites = await db.website.findMany({ select: { id: true, domain: true, primaryKeywords: true, secondaryKeywords: true }, orderBy: { name: "asc" } });
  const site = sites.find((s) => s.id === sp.site) ?? sites[0];
  if (!site) return <><PageHeader title="Keywords & rankings" /><Empty title="Add a website first" /></>;
  const cur = range(days);
  const prev = range(days, days);
  const where = { websiteId: site.id, source: "gsc" };
  const [now, before] = await Promise.all([
    db.keywordRank.groupBy({ by: ["keyword"], where: { ...where, date: { gte: cur.start, lt: cur.end }, ...(sp.q ? { keyword: { contains: sp.q } } : {}) }, _sum: { clicks: true, impressions: true }, _avg: { position: true }, orderBy: { _sum: { impressions: "desc" } }, take: 300 }),
    db.keywordRank.groupBy({ by: ["keyword"], where: { ...where, date: { gte: prev.start, lt: prev.end } }, _avg: { position: true } }),
  ]);
  const prevPos = new Map(before.map((b) => [b.keyword, b._avg.position]));
  const landing = await db.keywordRank.findMany({ where: { ...where, keyword: { in: now.slice(0, 300).map((n) => n.keyword) }, date: { gte: cur.start } }, orderBy: { date: "desc" }, distinct: ["keyword"], select: { keyword: true, url: true } });
  const urlFor = new Map(landing.map((l) => [l.keyword, l.url]));
  const tracked = [...(site.primaryKeywords as string[]), ...(site.secondaryKeywords as string[])].map((k) => k.toLowerCase());
  const nowMap = new Map(now.map((n) => [n.keyword.toLowerCase(), n]));
  const qs = (o: Record<string, string | undefined>) => `/crm/keywords?${new URLSearchParams(Object.entries({ site: site.id, days: String(days), q: sp.q, ...o }).filter(([, v]) => v) as [string, string][])}`;

  return (
    <>
      <PageHeader title="Keywords & rankings" subtitle="Real positions from Google Search Console (all countries combined). Third-party rank tracking per country needs a provider such as DataForSEO." actions={<Tabs active={qs({})} tabs={[7, 28, 90].map((n) => ({ href: qs({ days: String(n) }), label: `${n}d` }))} />} />
      <div className="mb-4 flex flex-wrap gap-3 text-sm">
        {sites.map((s) => <Link key={s.id} href={`/crm/keywords?site=${s.id}&days=${days}`} className={site.id === s.id ? "font-medium text-violet-700" : "text-slate-500 hover:text-violet-700"}>{s.domain}</Link>)}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Tracked target keywords">
          {tracked.length === 0 ? <div className="text-sm text-slate-400">Add primary/secondary keywords on the website.</div> : (
            <table className="w-full"><tbody>
              {tracked.map((k) => {
                const r = nowMap.get(k);
                return <tr key={k} className="border-t border-violet-50"><td className={`${td} text-xs`}>{k}</td><td className={`${td} text-right text-xs tabular-nums`}>{r ? r._avg.position?.toFixed(1) : <span className="text-slate-400">not ranking</span>}</td></tr>;
              })}
            </tbody></table>
          )}
        </Card>
        <Card title={`All queries (${now.length})`} className="lg:col-span-2" action={
          <form className="flex gap-2"><input type="hidden" name="site" value={site.id} /><input type="hidden" name="days" value={days} /><input name="q" defaultValue={sp.q} placeholder="Filter…" className="rounded-md border border-slate-200 px-2 py-1 text-xs" /></form>
        }>
          {now.length === 0 ? <Empty title="No ranking data">Connect Google under Integrations and set the Search Console property on the website, then run “Sync analytics”.</Empty> : (
            <div className="max-h-[640px] overflow-auto">
              <table className="w-full">
                <thead className="sticky top-0 bg-white"><tr><th className={th}>Query</th><th className={`${th} text-right`}>Position</th><th className={`${th} text-right`}>Change</th><th className={`${th} text-right`}>Clicks</th><th className={`${th} text-right`}>Impr.</th><th className={th}>Landing page</th></tr></thead>
                <tbody>
                  {now.map((r) => {
                    const p = r._avg.position ?? 0;
                    const pp = prevPos.get(r.keyword);
                    const change = pp != null ? pp - p : null;
                    return (
                      <tr key={r.keyword} className="border-t border-violet-50">
                        <td className={`${td} text-xs`}>{r.keyword}</td>
                        <td className={`${td} text-right tabular-nums`}>{p.toFixed(1)}</td>
                        <td className={`${td} text-right text-xs tabular-nums ${change == null ? "text-slate-400" : change >= 0 ? "text-emerald-700" : "text-rose-700"}`}>{change == null ? "new" : `${change >= 0 ? "▲" : "▼"} ${Math.abs(change).toFixed(1)}`}</td>
                        <td className={`${td} text-right tabular-nums`}>{r._sum.clicks}</td>
                        <td className={`${td} text-right tabular-nums`}>{r._sum.impressions?.toLocaleString()}</td>
                        <td className={`${td} max-w-[200px] truncate text-xs text-slate-500`}>{urlFor.get(r.keyword)?.replace(/^https?:\/\/[^/]+/, "")}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

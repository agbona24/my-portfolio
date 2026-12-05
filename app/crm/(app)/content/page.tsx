import Link from "next/link";
import type { ArticleStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/crm/db";
import { articlePerformance } from "@/lib/crm/metrics";
import { Badge, Card, Empty, PageHeader, Score, Tabs, fmtDate, td, th } from "@/components/crm/ui";

const TABS: { key: string; label: string; statuses?: ArticleStatus[] }[] = [
  { key: "all", label: "All" },
  { key: "calendar", label: "Calendar" },
  { key: "RESEARCHING", label: "In progress", statuses: ["RESEARCHING", "DRAFT"] },
  { key: "PENDING_APPROVAL", label: "Pending approval", statuses: ["PENDING_APPROVAL"] },
  { key: "SCHEDULED", label: "Scheduled", statuses: ["SCHEDULED", "APPROVED", "PUBLISHING"] },
  { key: "PUBLISHED", label: "Published", statuses: ["PUBLISHED"] },
  { key: "FAILED", label: "Failed", statuses: ["FAILED"] },
  { key: "REJECTED", label: "Rejected", statuses: ["REJECTED"] },
];

export default async function ContentStudio({ searchParams }: { searchParams: Promise<{ status?: string; site?: string; month?: string }> }) {
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === sp.status) ?? TABS[0];
  const sites = await db.website.findMany({ select: { id: true, domain: true }, orderBy: { name: "asc" } });
  const where: Prisma.ArticleWhereInput = { ...(tab.statuses ? { status: { in: tab.statuses } } : {}), ...(sp.site ? { websiteId: sp.site } : {}) };
  const counts = await db.article.groupBy({ by: ["status"], _count: true, where: sp.site ? { websiteId: sp.site } : {} });
  const count = (s?: ArticleStatus[]) => (s ? counts.filter((c) => s.includes(c.status)).reduce((n, c) => n + c._count, 0) : counts.reduce((n, c) => n + c._count, 0));
  const qs = (o: Record<string, string | undefined>) => `/crm/content?${new URLSearchParams(Object.entries({ status: sp.status, site: sp.site, ...o }).filter(([, v]) => v) as [string, string][])}`;

  if (tab.key === "calendar") return <Calendar sp={sp} sites={sites} tabs={TABS.map((t) => ({ href: qs({ status: t.key }), label: t.label, count: t.key === "calendar" ? undefined : count(t.statuses) }))} qs={qs} />;

  const articles = await db.article.findMany({ where, orderBy: { updatedAt: "desc" }, take: 200, include: { website: { select: { domain: true } } } });
  const perf = await articlePerformance(articles.map((a) => a.publishedUrl).filter((u): u is string => !!u).map((u) => u.replace(/\/$/, "")));

  return (
    <>
      <PageHeader title="Content Studio" subtitle="Every article the agents research, write, review and publish." />
      <Tabs active={qs({ status: tab.key })} tabs={TABS.map((t) => ({ href: qs({ status: t.key }), label: t.label, count: t.key === "calendar" ? undefined : count(t.statuses) }))} />
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <Link href={qs({ site: undefined })} className={!sp.site ? "font-medium text-violet-700" : "text-slate-500"}>All sites</Link>
        {sites.map((s) => (
          <Link key={s.id} href={qs({ site: s.id })} className={sp.site === s.id ? "font-medium text-violet-700" : "text-slate-500 hover:text-violet-700"}>{s.domain}</Link>
        ))}
      </div>
      <Card>
        {articles.length === 0 ? (
          <Empty title="No articles here yet">Articles appear as the agent fills publishing slots, or use “Generate an article now” in Agent Control.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className={th}>Title</th><th className={th}>Keyword · intent</th><th className={th}>Status</th>
                  <th className={`${th} text-right`}>SEO</th><th className={`${th} text-right`}>Quality</th>
                  <th className={`${th} text-right`}>Clicks</th><th className={`${th} text-right`}>Impr.</th><th className={th}>Date</th>
                </tr>
              </thead>
              <tbody>
                {articles.map((a) => {
                  const p = a.publishedUrl ? perf.get(a.publishedUrl.replace(/\/$/, "")) : undefined;
                  return (
                    <tr key={a.id} className="border-t border-violet-50 align-top">
                      <td className={td}>
                        <Link href={`/crm/content/${a.id}`} className="font-medium text-slate-900 hover:text-violet-700">{a.title}</Link>
                        <div className="text-xs text-slate-400">{a.website.domain} · {a.category ?? "—"} · {a.author ?? "—"} · {a.wordCount} words</div>
                      </td>
                      <td className={`${td} text-xs`}>{a.targetKeyword ?? "—"}<div className="text-slate-400">{a.intent}</div></td>
                      <td className={td}><Badge status={a.status} /></td>
                      <td className={`${td} text-right`}><Score value={a.seoScore} /></td>
                      <td className={`${td} text-right`}><Score value={a.qualityScore} /></td>
                      <td className={`${td} text-right tabular-nums`}>{a.status === "PUBLISHED" ? (p?.clicks ?? "—") : ""}</td>
                      <td className={`${td} text-right tabular-nums`}>{a.status === "PUBLISHED" ? (p?.impressions.toLocaleString() ?? "—") : ""}</td>
                      <td className={`${td} whitespace-nowrap text-xs text-slate-500`}>{fmtDate(a.publishedAt ?? a.scheduledFor ?? a.updatedAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}

async function Calendar({ sp, sites, tabs, qs }: { sp: { month?: string; site?: string }; sites: { id: string; domain: string }[]; tabs: { href: string; label: string; count?: number }[]; qs: (o: Record<string, string | undefined>) => string }) {
  const now = new Date();
  const [y, m] = (sp.month ?? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`).split("-").map(Number);
  const start = new Date(y, m - 1, 1);
  const end = new Date(y, m, 1);
  const items = await db.article.findMany({
    where: {
      ...(sp.site ? { websiteId: sp.site } : {}),
      OR: [{ publishedAt: { gte: start, lt: end } }, { scheduledFor: { gte: start, lt: end } }, { status: { in: ["RESEARCHING", "DRAFT", "PENDING_APPROVAL"] }, createdAt: { gte: start, lt: end } }],
    },
    select: { id: true, title: true, status: true, publishedAt: true, scheduledFor: true, createdAt: true, websiteId: true },
  });
  const byDay = new Map<number, typeof items>();
  for (const a of items) {
    const d = (a.publishedAt ?? a.scheduledFor ?? a.createdAt).getDate();
    byDay.set(d, [...(byDay.get(d) ?? []), a]);
  }
  const lead = (start.getDay() + 6) % 7; // Monday-first
  const daysIn = new Date(y, m, 0).getDate();
  const prevM = new Date(y, m - 2, 1);
  const nextM = new Date(y, m, 1);
  const mk = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  return (
    <>
      <PageHeader title="Content Studio" subtitle="Content calendar" />
      <Tabs active={qs({ status: "calendar" })} tabs={tabs} />
      <Card
        title={start.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
        action={
          <div className="flex gap-3 text-sm">
            <Link href={qs({ status: "calendar", month: mk(prevM) })} className="text-violet-700">← Prev</Link>
            <Link href={qs({ status: "calendar", month: mk(nextM) })} className="text-violet-700">Next →</Link>
          </div>
        }
      >
        <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-violet-100 bg-violet-100 text-xs">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="bg-violet-50/60 px-2 py-1.5 font-medium text-slate-500">{d}</div>)}
          {Array.from({ length: lead }).map((_, i) => <div key={`l${i}`} className="min-h-24 bg-white" />)}
          {Array.from({ length: daysIn }, (_, i) => i + 1).map((d) => (
            <div key={d} className="min-h-24 bg-white p-1.5">
              <div className="mb-1 text-slate-400">{d}</div>
              <div className="space-y-1">
                {(byDay.get(d) ?? []).slice(0, 4).map((a) => (
                  <Link key={a.id} href={`/crm/content/${a.id}`} className="block truncate rounded px-1 py-0.5 hover:bg-violet-50" title={`${a.title} (${a.status})`}>
                    <span className={`mr-1 inline-block h-1.5 w-1.5 rounded-full ${a.status === "PUBLISHED" ? "bg-emerald-500" : a.status === "SCHEDULED" ? "bg-sky-500" : a.status === "PENDING_APPROVAL" ? "bg-amber-500" : "bg-slate-300"}`} />
                    {a.title}
                  </Link>
                ))}
                {(byDay.get(d)?.length ?? 0) > 4 && <div className="text-slate-400">+{byDay.get(d)!.length - 4} more</div>}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 flex gap-4 text-xs text-slate-500">
          <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-500" />Published</span>
          <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-sky-500" />Scheduled</span>
          <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-amber-500" />Pending approval</span>
          <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-slate-300" />In progress</span>
        </div>
      </Card>
      {sites.length === 0 && <div className="mt-4 text-sm text-slate-500">Add a website to start planning content.</div>}
    </>
  );
}

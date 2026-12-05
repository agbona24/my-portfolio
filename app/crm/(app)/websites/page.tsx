import Link from "next/link";
import { db } from "@/lib/crm/db";
import { getUser, can } from "@/lib/crm/auth";
import { dashboard } from "@/lib/crm/metrics";
import { Badge, Card, Empty, PageHeader, btn } from "@/components/crm/ui";

export default async function Websites() {
  const user = (await getUser())!;
  const sites = await db.website.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { articles: { where: { status: "PUBLISHED" } } } } } });
  const stats = await Promise.all(sites.map((s) => dashboard(28, s.id)));
  return (
    <>
      <PageHeader title="Websites" subtitle="Connected sites and their content strategies." actions={can(user, "OWNER") && <Link href="/crm/websites/new" className={btn.primary}>Add website</Link>} />
      {sites.length === 0 ? (
        <Empty title="No websites yet">Add azeezagbona.com first. Each site gets its own voice, keywords, autonomy mode and publishing target.</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {sites.map((s, i) => (
            <Link key={s.id} href={`/crm/websites/${s.id}`}>
              <Card className="h-full hover:border-violet-300">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-medium text-slate-900">{s.name}</div>
                    <div className="text-sm text-slate-500">{s.domain}</div>
                  </div>
                  <Badge status={s.status} />
                </div>
                <div className="mt-2 text-xs text-slate-500">{s.category}</div>
                <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                  <div><div className="text-lg font-semibold tabular-nums">{stats[i].kpis.clicks.value ?? "—"}</div><div className="text-[11px] text-slate-500">clicks 28d</div></div>
                  <div><div className="text-lg font-semibold tabular-nums">{s._count.articles}</div><div className="text-[11px] text-slate-500">published</div></div>
                  <div><div className="text-lg font-semibold tabular-nums">{s.articlesPerDay}</div><div className="text-[11px] text-slate-500">per day</div></div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge status={s.autonomyMode === "MANUAL" ? "DRAFT" : "SCHEDULED"}>{s.autonomyMode.replace("_", " ").toLowerCase()}</Badge>
                  <Badge status={s.publishTarget === "NONE" ? "NOT_CONFIGURED" : "CONNECTED"}>{s.publishTarget === "NONE" ? "no publishing" : s.publishTarget.replace("_", " ").toLowerCase()}</Badge>
                  {!s.domainVerified && <Badge status="warning">domain unverified</Badge>}
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

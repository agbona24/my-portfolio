import { NextResponse } from "next/server";
import { db } from "@/lib/crm/db";
import { getUser } from "@/lib/crm/auth";

export const dynamic = "force-dynamic";

const csv = (rows: (string | number | null | undefined)[][]) =>
  rows.map((r) => r.map((v) => (v == null ? "" : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v))).join(",")).join("\n");

export async function GET(req: Request) {
  if (!(await getUser())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const u = new URL(req.url);
  const type = u.searchParams.get("type");
  const from = new Date(`${u.searchParams.get("from")}T00:00:00Z`);
  const to = new Date(`${u.searchParams.get("to")}T00:00:00Z`);
  if (isNaN(from.getTime()) || isNaN(to.getTime())) return NextResponse.json({ error: "Bad dates" }, { status: 400 });
  const siteId = u.searchParams.get("site") || undefined;
  const site = siteId ? { websiteId: siteId } : {};
  const w = { ...site, date: { gte: from, lt: to } };
  let rows: (string | number | null | undefined)[][] = [];

  if (type === "daily") {
    const r = await db.analyticsDaily.findMany({ where: { ...w, dimension: "site" }, orderBy: { date: "asc" }, include: { website: { select: { domain: true } } } });
    rows = [["date", "website", "source", "clicks", "impressions", "ctr", "position", "sessions", "users", "conversions"], ...r.map((x) => [x.date.toISOString().slice(0, 10), x.website.domain, x.source, x.clicks, x.impressions, x.ctr, x.position, x.sessions, x.users, x.conversions])];
  } else if (type === "pages") {
    const r = await db.analyticsDaily.groupBy({ by: ["key"], where: { ...w, source: "gsc", dimension: "page" }, _sum: { clicks: true, impressions: true }, _avg: { position: true }, orderBy: { _sum: { clicks: "desc" } } });
    rows = [["page", "clicks", "impressions", "avg_position"], ...r.map((x) => [x.key, x._sum.clicks, x._sum.impressions, x._avg.position?.toFixed(2)])];
  } else if (type === "keywords") {
    const r = await db.keywordRank.groupBy({ by: ["keyword"], where: w, _sum: { clicks: true, impressions: true }, _avg: { position: true }, orderBy: { _sum: { impressions: "desc" } } });
    rows = [["keyword", "clicks", "impressions", "avg_position"], ...r.map((x) => [x.keyword, x._sum.clicks, x._sum.impressions, x._avg.position?.toFixed(2)])];
  } else if (type === "articles") {
    const r = await db.article.findMany({ where: { ...site, createdAt: { gte: from, lt: to } }, include: { website: { select: { domain: true } } }, orderBy: { createdAt: "asc" } });
    rows = [["title", "website", "status", "keyword", "category", "seo_score", "quality_score", "words", "published_at", "url"], ...r.map((a) => [a.title, a.website.domain, a.status, a.targetKeyword, a.category, a.seoScore, a.qualityScore, a.wordCount, a.publishedAt?.toISOString(), a.publishedUrl])];
  } else if (type === "leads") {
    const r = await db.lead.findMany({ where: { ...site, createdAt: { gte: from, lt: to } }, include: { website: { select: { domain: true } }, article: { select: { title: true } } }, orderBy: { createdAt: "asc" } });
    rows = [["created_at", "website", "name", "email", "type", "source", "landing_page", "article", "referrer"], ...r.map((l) => [l.createdAt.toISOString(), l.website?.domain, l.name, l.email, l.type, l.source, l.landingPage, l.article?.title, l.referrer])];
  } else {
    return NextResponse.json({ error: "Unknown export type" }, { status: 400 });
  }
  return new NextResponse(csv(rows), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${type}-${u.searchParams.get("from")}-${u.searchParams.get("to")}.csv"` },
  });
}

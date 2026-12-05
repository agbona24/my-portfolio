import { db } from "./db";

const DAY = 86400_000;
export const dayKey = (d: Date) => d.toISOString().slice(0, 10);

export function range(days: number, offsetDays = 0) {
  const end = new Date(Date.now() - offsetDays * DAY);
  end.setUTCHours(0, 0, 0, 0);
  const start = new Date(end.getTime() - days * DAY);
  return { start, end };
}

export function dateSeries(start: Date, end: Date) {
  const out: string[] = [];
  for (let t = start.getTime(); t < end.getTime(); t += DAY) out.push(dayKey(new Date(t)));
  return out;
}

const pct = (cur: number | null, prev: number | null) => (cur == null || prev == null || prev === 0 ? null : ((cur - prev) / prev) * 100);

/** Aggregates with explicit null when a source has no data (not connected). */
export async function searchTotals(websiteId: string | undefined, start: Date, end: Date) {
  const where = { ...(websiteId ? { websiteId } : {}), date: { gte: start, lt: end } };
  const [gsc, gscAny, ga4Organic, ga4Any, pages] = await Promise.all([
    db.analyticsDaily.aggregate({ where: { ...where, source: "gsc", dimension: "site" }, _sum: { clicks: true, impressions: true } }),
    db.analyticsDaily.count({ where: { ...(websiteId ? { websiteId } : {}), source: "gsc" } }),
    db.analyticsDaily.aggregate({ where: { ...where, source: "ga4", dimension: "channel", key: "Organic Search" }, _sum: { sessions: true, conversions: true } }),
    db.analyticsDaily.count({ where: { ...(websiteId ? { websiteId } : {}), source: "ga4" } }),
    db.analyticsDaily.groupBy({ by: ["keyHash"], where: { ...where, source: "gsc", dimension: "page", impressions: { gt: 0 } } }),
  ]);
  // Impression-weighted average position.
  const posRows = await db.analyticsDaily.findMany({ where: { ...where, source: "gsc", dimension: "site" }, select: { position: true, impressions: true } });
  const impSum = posRows.reduce((s, r) => s + (r.impressions ?? 0), 0);
  const avgPos = impSum ? posRows.reduce((s, r) => s + (r.position ?? 0) * (r.impressions ?? 0), 0) / impSum : null;
  const hasGsc = gscAny > 0;
  const hasGa4 = ga4Any > 0;
  return {
    clicks: hasGsc ? (gsc._sum.clicks ?? 0) : null,
    impressions: hasGsc ? (gsc._sum.impressions ?? 0) : null,
    ctr: hasGsc && gsc._sum.impressions ? (gsc._sum.clicks ?? 0) / gsc._sum.impressions : hasGsc ? 0 : null,
    position: hasGsc ? avgPos : null,
    pagesInSearch: hasGsc ? pages.length : null,
    organicSessions: hasGa4 ? (ga4Organic._sum.sessions ?? 0) : null,
    organicConversions: hasGa4 ? (ga4Organic._sum.conversions ?? 0) : null,
  };
}

export async function dashboard(days = 28, websiteId?: string) {
  const cur = range(days);
  const prev = range(days, days);
  const site = websiteId ? { websiteId } : {};
  const [t, p] = await Promise.all([searchTotals(websiteId, cur.start, cur.end), searchTotals(websiteId, prev.start, prev.end)]);

  const [publishedCur, publishedPrev, leadsCur, leadsPrev, leadsEver] = await Promise.all([
    db.article.count({ where: { ...site, status: "PUBLISHED", publishedAt: { gte: cur.start } } }),
    db.article.count({ where: { ...site, status: "PUBLISHED", publishedAt: { gte: prev.start, lt: cur.start } } }),
    db.lead.count({ where: { ...site, createdAt: { gte: cur.start } } }),
    db.lead.count({ where: { ...site, createdAt: { gte: prev.start, lt: cur.start } } }),
    db.lead.count({ where: site }),
  ]);

  const dates = dateSeries(cur.start, cur.end);
  const [clickRows, imprRows, organicRows, pubRows] = await Promise.all([
    db.analyticsDaily.groupBy({ by: ["date"], where: { ...site, source: "gsc", dimension: "site", date: { gte: cur.start, lt: cur.end } }, _sum: { clicks: true, impressions: true } }),
    db.analyticsDaily.groupBy({ by: ["date"], where: { ...site, source: "gsc", dimension: "site", date: { gte: cur.start, lt: cur.end } }, _avg: { position: true } }),
    db.analyticsDaily.groupBy({ by: ["date"], where: { ...site, source: "ga4", dimension: "channel", key: "Organic Search", date: { gte: cur.start, lt: cur.end } }, _sum: { sessions: true } }),
    db.article.findMany({ where: { ...site, status: "PUBLISHED", publishedAt: { gte: cur.start } }, select: { publishedAt: true } }),
  ]);
  const byDate = <T,>(rows: T[], get: (r: T) => [Date, number | null]) => {
    const m = new Map<string, number>();
    for (const r of rows) {
      const [d, v] = get(r);
      m.set(dayKey(d), v ?? 0);
    }
    return m;
  };
  const clicks = byDate(clickRows, (r) => [r.date, r._sum.clicks]);
  const impressions = byDate(clickRows, (r) => [r.date, r._sum.impressions]);
  const position = byDate(imprRows, (r) => [r.date, r._avg.position]);
  const organic = byDate(organicRows, (r) => [r.date, r._sum.sessions]);
  const pubs = new Map<string, number>();
  for (const a of pubRows) if (a.publishedAt) pubs.set(dayKey(a.publishedAt), (pubs.get(dayKey(a.publishedAt)) ?? 0) + 1);

  return {
    days,
    kpis: {
      organicVisitors: { value: t.organicSessions, delta: pct(t.organicSessions, p.organicSessions) },
      clicks: { value: t.clicks, delta: pct(t.clicks, p.clicks) },
      impressions: { value: t.impressions, delta: pct(t.impressions, p.impressions) },
      position: { value: t.position, delta: t.position != null && p.position ? ((p.position - t.position) / p.position) * 100 : null },
      published: { value: publishedCur, delta: pct(publishedCur, publishedPrev) },
      pagesInSearch: { value: t.pagesInSearch, delta: pct(t.pagesInSearch, p.pagesInSearch) },
      referringDomains: { value: null as number | null, delta: null },
      leads: { value: leadsEver ? leadsCur : null, delta: pct(leadsCur, leadsPrev) },
    },
    series: {
      clicks: dates.map((x) => ({ x, y: t.clicks == null ? null : (clicks.get(x) ?? null) })),
      impressions: dates.map((x) => ({ x, y: t.impressions == null ? null : (impressions.get(x) ?? null) })),
      position: dates.map((x) => ({ x, y: position.get(x) ?? null })),
      organic: dates.map((x) => ({ x, y: t.organicSessions == null ? null : (organic.get(x) ?? null) })),
      published: dates.map((x) => ({ x, y: pubs.get(x) ?? 0 })),
    },
  };
}

export async function breakdown(days: number, websiteId?: string) {
  const { start, end } = range(days);
  const site = websiteId ? { websiteId } : {};
  const w = { ...site, date: { gte: start, lt: end } };
  const [countries, channels, aiRefs, queries, pages] = await Promise.all([
    db.analyticsDaily.groupBy({ by: ["key"], where: { ...w, source: "gsc", dimension: "country" }, _sum: { clicks: true }, orderBy: { _sum: { clicks: "desc" } }, take: 8 }),
    db.analyticsDaily.groupBy({ by: ["key"], where: { ...w, source: "ga4", dimension: "channel" }, _sum: { sessions: true }, orderBy: { _sum: { sessions: "desc" } }, take: 8 }),
    db.analyticsDaily.groupBy({ by: ["key"], where: { ...w, source: "ga4", dimension: "ai_referral" }, _sum: { sessions: true }, orderBy: { _sum: { sessions: "desc" } }, take: 8 }),
    db.keywordRank.groupBy({ by: ["keyword"], where: { ...w, source: "gsc" }, _sum: { clicks: true, impressions: true }, _avg: { position: true }, orderBy: { _sum: { clicks: "desc" } }, take: 10 }),
    db.analyticsDaily.groupBy({ by: ["key"], where: { ...w, source: "gsc", dimension: "page" }, _sum: { clicks: true, impressions: true }, _avg: { position: true }, orderBy: { _sum: { clicks: "desc" } }, take: 10 }),
  ]);
  return {
    countries: countries.map((r) => ({ label: r.key || "Unknown", value: r._sum.clicks ?? 0 })),
    channels: channels.map((r) => ({ label: r.key || "(not set)", value: r._sum.sessions ?? 0 })),
    aiReferrals: aiRefs.map((r) => ({ label: r.key, value: r._sum.sessions ?? 0 })),
    queries: queries.map((q) => ({ keyword: q.keyword, clicks: q._sum.clicks ?? 0, impressions: q._sum.impressions ?? 0, position: q._avg.position })),
    pages: pages.map((q) => ({ url: q.key, clicks: q._sum.clicks ?? 0, impressions: q._sum.impressions ?? 0, position: q._avg.position })),
  };
}

/** Clicks/impressions for an article URL from GSC page rows. */
export async function articlePerformance(urls: string[], days = 28) {
  if (!urls.length) return new Map<string, { clicks: number; impressions: number }>();
  const { start } = range(days);
  const rows = await db.analyticsDaily.groupBy({
    by: ["key"],
    where: { source: "gsc", dimension: "page", key: { in: urls.flatMap((u) => [u, `${u}/`]) }, date: { gte: start } },
    _sum: { clicks: true, impressions: true },
  });
  const m = new Map<string, { clicks: number; impressions: number }>();
  for (const r of rows) {
    const k = r.key.replace(/\/$/, "");
    const prev = m.get(k) ?? { clicks: 0, impressions: 0 };
    m.set(k, { clicks: prev.clicks + (r._sum.clicks ?? 0), impressions: prev.impressions + (r._sum.impressions ?? 0) });
  }
  return m;
}

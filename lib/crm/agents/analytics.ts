import { randomUUID } from "crypto";
import { Prisma } from "@prisma/client";
import { db } from "../db";
import { sha1 } from "../crypto";
import { getCredentials, markSynced } from "../integrations/store";
import { GA4_SCOPE, GSC_SCOPE, googleAccessToken } from "../integrations/google";
import { SkipRun, type RunContext } from "./run";

const AI_REFERRERS = /chatgpt|openai|perplexity|gemini|bard|copilot|claude|anthropic|you\.com|phind/i;
const day = (d: Date) => d.toISOString().slice(0, 10);

interface Row {
  date: string;
  source: string;
  dimension: string;
  key: string;
  clicks?: number | null;
  impressions?: number | null;
  ctr?: number | null;
  position?: number | null;
  sessions?: number | null;
  users?: number | null;
  conversions?: number | null;
}

/** Bulk upsert (INSERT … ON DUPLICATE KEY UPDATE), 400 rows per statement. */
async function upsertAnalytics(websiteId: string, rows: Row[]) {
  for (let i = 0; i < rows.length; i += 400) {
    const chunk = rows.slice(i, i + 400);
    const values = chunk.map(
      (r) =>
        Prisma.sql`(${randomUUID()}, ${websiteId}, ${r.date}, ${r.source}, ${r.dimension}, ${r.key.slice(0, 1024)}, ${sha1(r.key)}, ${r.clicks ?? null}, ${r.impressions ?? null}, ${r.ctr ?? null}, ${r.position ?? null}, ${r.sessions ?? null}, ${r.users ?? null}, ${r.conversions ?? null})`,
    );
    await db.$executeRaw`
      INSERT INTO AnalyticsDaily (id, websiteId, date, source, dimension, \`key\`, keyHash, clicks, impressions, ctr, position, sessions, users, conversions)
      VALUES ${Prisma.join(values)}
      ON DUPLICATE KEY UPDATE clicks = VALUES(clicks), impressions = VALUES(impressions), ctr = VALUES(ctr), position = VALUES(position),
        sessions = VALUES(sessions), users = VALUES(users), conversions = VALUES(conversions)`;
  }
}

async function upsertRanks(websiteId: string, rows: { date: string; keyword: string; country: string; position: number; clicks: number; impressions: number; url?: string }[]) {
  for (let i = 0; i < rows.length; i += 400) {
    const values = rows.slice(i, i + 400).map(
      (r) => Prisma.sql`(${randomUUID()}, ${websiteId}, ${r.keyword.slice(0, 512)}, ${sha1(r.keyword)}, ${r.country}, ${r.date}, ${r.position}, ${r.clicks}, ${r.impressions}, ${r.url?.slice(0, 1024) ?? null}, 'gsc')`,
    );
    await db.$executeRaw`
      INSERT INTO KeywordRank (id, websiteId, keyword, keywordHash, country, date, position, clicks, impressions, url, source)
      VALUES ${Prisma.join(values)}
      ON DUPLICATE KEY UPDATE position = VALUES(position), clicks = VALUES(clicks), impressions = VALUES(impressions), url = VALUES(url)`;
  }
}

async function gscQuery(token: string, property: string, body: object) {
  const res = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(property)}/searchAnalytics/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Search Console ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return ((await res.json()) as { rows?: { keys: string[]; clicks: number; impressions: number; ctr: number; position: number }[] }).rows ?? [];
}

async function ga4Report(token: string, propertyId: string, body: object) {
  const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`GA4 ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return ((await res.json()) as { rows?: { dimensionValues: { value: string }[]; metricValues: { value: string }[] }[] }).rows ?? [];
}

export async function runAnalyticsSync(ctx: RunContext, p: { websiteId: string }) {
  const w = await db.website.findUniqueOrThrow({ where: { id: p.websiteId } });
  const g = await getCredentials("google_service_account");
  if (!g) throw new SkipRun("Google service account is not connected");
  if (!w.gscProperty && !w.ga4PropertyId) throw new SkipRun(`${w.domain} has no Search Console property or GA4 property set`);

  const hasData = await db.analyticsDaily.count({ where: { websiteId: w.id } });
  const end = new Date(Date.now() - 2 * 86400_000); // GSC data lags ~2 days
  const start = new Date(end.getTime() - (hasData ? 7 : 90) * 86400_000); // first sync captures a 90-day baseline
  const range = { startDate: day(start), endDate: day(end) };
  const parts: string[] = [];

  try {
    if (w.gscProperty) {
      const token = await googleAccessToken(g.creds.serviceAccountJson, [GSC_SCOPE]);
      const base = { ...range, dataState: "final", rowLimit: 25000 };
      const site = await gscQuery(token, w.gscProperty, { ...base, dimensions: ["date"] });
      const pages = await gscQuery(token, w.gscProperty, { ...base, dimensions: ["date", "page"] });
      const countries = await gscQuery(token, w.gscProperty, { ...base, dimensions: ["date", "country"] });
      const queries = await gscQuery(token, w.gscProperty, { ...base, dimensions: ["date", "query", "page"], rowLimit: 25000 });
      const m = (r: { clicks: number; impressions: number; ctr: number; position: number }) => ({ clicks: r.clicks, impressions: r.impressions, ctr: r.ctr, position: r.position });
      await upsertAnalytics(w.id, [
        ...site.map((r) => ({ date: r.keys[0], source: "gsc", dimension: "site", key: "", ...m(r) })),
        ...pages.map((r) => ({ date: r.keys[0], source: "gsc", dimension: "page", key: r.keys[1], ...m(r) })),
        ...countries.map((r) => ({ date: r.keys[0], source: "gsc", dimension: "country", key: r.keys[1].toUpperCase(), ...m(r) })),
      ]);
      // Keep the best-ranking page per query/day.
      const best = new Map<string, (typeof queries)[number]>();
      for (const r of queries) {
        const k = `${r.keys[0]}|${r.keys[1]}`;
        const cur = best.get(k);
        if (!cur || r.position < cur.position) best.set(k, r);
      }
      await upsertRanks(
        w.id,
        [...best.values()].map((r) => ({ date: r.keys[0], keyword: r.keys[1], url: r.keys[2], country: "all", position: r.position, clicks: r.clicks, impressions: r.impressions })),
      );
      parts.push(`GSC ${site.length} days, ${pages.length} page rows, ${best.size} query rows`);
    }
    if (w.ga4PropertyId) {
      const token = await googleAccessToken(g.creds.serviceAccountJson, [GA4_SCOPE]);
      const dateRanges = [range];
      const metrics = [{ name: "sessions" }, { name: "totalUsers" }, { name: "keyEvents" }];
      const toRow = (dimension: string, keyIdx: number | null) => (r: { dimensionValues: { value: string }[]; metricValues: { value: string }[] }) => {
        const d = r.dimensionValues[0].value;
        return {
          date: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`,
          source: "ga4",
          dimension,
          key: keyIdx == null ? "" : r.dimensionValues[keyIdx].value,
          sessions: Number(r.metricValues[0].value),
          users: Number(r.metricValues[1].value),
          conversions: Math.round(Number(r.metricValues[2].value)),
        };
      };
      const site = await ga4Report(token, w.ga4PropertyId, { dateRanges, metrics, dimensions: [{ name: "date" }], limit: 1000 });
      const channels = await ga4Report(token, w.ga4PropertyId, { dateRanges, metrics, dimensions: [{ name: "date" }, { name: "sessionDefaultChannelGroup" }], limit: 10000 });
      const countries = await ga4Report(token, w.ga4PropertyId, { dateRanges, metrics, dimensions: [{ name: "date" }, { name: "country" }], limit: 10000 });
      const sources = await ga4Report(token, w.ga4PropertyId, { dateRanges, metrics, dimensions: [{ name: "date" }, { name: "sessionSource" }], limit: 10000 });
      await upsertAnalytics(w.id, [
        ...site.map(toRow("site", null)),
        ...channels.map(toRow("channel", 1)),
        ...countries.map(toRow("country", 1)),
        ...sources.filter((r) => AI_REFERRERS.test(r.dimensionValues[1].value)).map(toRow("ai_referral", 1)),
      ]);
      parts.push(`GA4 ${site.length} days, ${channels.length} channel rows`);
    }
    await markSynced(g.row.id);
  } catch (e) {
    await markSynced(g.row.id, e instanceof Error ? e.message : String(e));
    throw e;
  }
  return { summary: `Synced ${w.domain}: ${parts.join("; ")}` };
}

/** Flags high-impression/low-CTR and declining pages from Search Console data. */
export async function runContentRefresh(ctx: RunContext, p: { websiteId: string }) {
  const w = await db.website.findUniqueOrThrow({ where: { id: p.websiteId } });
  const now = Date.now();
  const cur = new Date(now - 30 * 86400_000);
  const prev = new Date(now - 58 * 86400_000);
  const agg = async (from: Date, to: Date) =>
    db.analyticsDaily.groupBy({
      by: ["key"],
      where: { websiteId: w.id, source: "gsc", dimension: "page", date: { gte: from, lt: to } },
      _sum: { clicks: true, impressions: true },
      _avg: { position: true },
    });
  const [current, previous] = await Promise.all([agg(cur, new Date(now)), agg(prev, cur)]);
  if (!current.length) throw new SkipRun(`No Search Console page data for ${w.domain} yet`);
  const prevMap = new Map(previous.map((r) => [r.key, r._sum.clicks ?? 0]));
  const runId = `refresh-${day(new Date())}`;
  const out: { url: string; detail: string; fix: string; severity: string }[] = [];
  for (const r of current) {
    const imp = r._sum.impressions ?? 0;
    const clicks = r._sum.clicks ?? 0;
    const pos = r._avg.position ?? 100;
    const ctr = imp ? clicks / imp : 0;
    if (imp >= 200 && ctr < 0.015 && pos <= 20)
      out.push({ url: r.key, severity: "warning", detail: `${imp} impressions, CTR ${(ctr * 100).toFixed(1)}%, avg position ${pos.toFixed(1)} (last 28 days)`, fix: "Rewrite the title and meta description to match the dominant query's intent; keep the URL unchanged." });
    const before = prevMap.get(r.key) ?? 0;
    if (before >= 20 && clicks < before * 0.6)
      out.push({ url: r.key, severity: "warning", detail: `Clicks fell from ${before} to ${clicks} (28-day periods)`, fix: "Check for outdated information and new competing pages; refresh facts, add missing subtopics, keep the URL." });
  }
  await db.$transaction([
    db.auditIssue.deleteMany({ where: { websiteId: w.id, type: "content_opportunity", status: "OPEN" } }),
    db.auditIssue.createMany({ data: out.map((o) => ({ websiteId: w.id, auditRunId: runId, url: o.url.slice(0, 1024), type: "content_opportunity", severity: o.severity, detail: o.detail, proposedFix: o.fix })) }),
  ]);
  return { summary: `Found ${out.length} refresh opportunities on ${w.domain}` };
}

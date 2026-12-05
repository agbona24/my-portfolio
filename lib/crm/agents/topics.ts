import { z } from "zod";
import type { Website } from "@prisma/client";
import { db } from "../db";
import { structured, webResearch } from "../llm";
import { getSettings } from "../settings";
import { formatKnowledge, retrieveKnowledge } from "../knowledge";
import { getCredentials } from "../integrations/store";
import { jaccard } from "../seo";
import type { RunContext } from "./run";

const TopicSchema = z.object({
  topics: z.array(
    z.object({
      title: z.string(),
      primaryKeyword: z.string(),
      secondaryKeywords: z.array(z.string()),
      intent: z.enum(["informational", "commercial", "transactional", "navigational"]),
      format: z.enum(["guide", "how-to", "comparison", "opinion", "case-study", "listicle", "tutorial", "explainer"]),
      cluster: z.string(),
      category: z.string(),
      relevanceScore: z.number().int().min(0).max(100),
      businessScore: z.number().int().min(0).max(100),
      competitionScore: z.number().int().min(0).max(100),
      rationale: z.string(),
      sourceUrls: z.array(z.string()),
    }),
  ),
});

const list = (v: unknown) => (Array.isArray(v) ? (v as string[]) : []);

export function siteBrief(w: Website) {
  return [
    `Website: ${w.name} (${w.domain}) — ${w.category}`,
    `Audience: ${w.audience}`,
    `Target countries: ${list(w.targetCountries).join(", ") || "global"}`,
    `Primary keywords: ${list(w.primaryKeywords).join(", ")}`,
    `Secondary keywords: ${list(w.secondaryKeywords).join(", ")}`,
    `Content categories: ${list(w.contentCategories).join(", ")}`,
    `Brand voice: ${w.brandVoice}`,
    `Author: ${w.authorName} — ${w.authorBio}`,
  ].join("\n");
}

/** Real monthly volumes from DataForSEO when connected; otherwise null (never invented). */
async function keywordVolumes(keywords: string[], countries: string[]) {
  const c = await getCredentials("dataforseo");
  if (!c || !keywords.length) return { source: "llm_estimate", volumes: new Map<string, number>() };
  const auth = `Basic ${Buffer.from(`${c.creds.login}:${c.creds.password}`).toString("base64")}`;
  const res = await fetch("https://api.dataforseo.com/v3/keywords_data/google_ads/search_volume/live", {
    method: "POST",
    headers: { Authorization: auth, "Content-Type": "application/json" },
    body: JSON.stringify([{ keywords: keywords.slice(0, 100), location_name: countries[0] || "United States", language_code: "en" }]),
  });
  const data = (await res.json()) as { tasks?: { result?: { keyword: string; search_volume: number | null }[] }[] };
  const volumes = new Map<string, number>();
  for (const r of data.tasks?.[0]?.result ?? []) if (r.search_volume != null) volumes.set(r.keyword.toLowerCase(), r.search_volume);
  return { source: "dataforseo", volumes };
}

function opportunity(t: { relevanceScore: number; businessScore: number; competitionScore: number }, demand: number | null, clusterCount: number) {
  const demandScore = demand == null ? 50 : Math.min(100, Math.round(Math.log10(demand + 1) * 25)); // 10k/mo ≈ 100
  const authority = Math.min(100, 40 + clusterCount * 15); // building on an existing cluster compounds authority
  return Math.round(t.relevanceScore * 0.3 + t.businessScore * 0.25 + demandScore * 0.2 + t.competitionScore * 0.15 + authority * 0.1);
}

export async function discoverTopics(ctx: RunContext, websiteId: string, theme?: string) {
  const w = await db.website.findUniqueOrThrow({ where: { id: websiteId } });
  const settings = await getSettings();
  const kb = await retrieveKnowledge(`${theme ?? ""} ${w.category} ${list(w.primaryKeywords).join(" ")}`, 8);

  // Search Console queries where the site already appears but ranks poorly = proven demand.
  const since = new Date(Date.now() - 28 * 86400_000);
  const gscQueries = await db.keywordRank.groupBy({
    by: ["keyword"],
    where: { websiteId, source: "gsc", date: { gte: since } },
    _sum: { impressions: true, clicks: true },
    _avg: { position: true },
    orderBy: { _sum: { impressions: "desc" } },
    take: 30,
  });
  const gscLines = gscQueries
    .filter((q) => (q._avg.position ?? 0) > 6)
    .map((q) => `- "${q.keyword}": ${q._sum.impressions} impressions, ${q._sum.clicks} clicks, avg position ${q._avg.position?.toFixed(1)}`);

  const existing = await db.article.findMany({ where: { websiteId }, select: { title: true, targetKeyword: true, cluster: true } });
  const existingTopics = await db.topic.findMany({ where: { websiteId, status: { in: ["SUGGESTED", "APPROVED"] } }, select: { title: true, primaryKeyword: true } });

  await ctx.log(`Researching ${theme ? `“${theme}”` : "new"} topics for ${w.domain}`);
  const research = await webResearch(ctx, {
    system:
      "You are a trend and search-intent researcher for a technology publication. Use web search to find what is genuinely new and what people are actually asking. Report concise notes; cite sources.",
    prompt: `${siteBrief(w)}\n\nFocus theme: ${theme ?? "any of the site's themes"}\n\nFind: (1) notable developments from the last 60 days, (2) questions business owners and practitioners in the target countries are asking, (3) queries where current top results are thin, outdated or generic, (4) emerging tools or practices. Prefer primary sources. Return bullet-point notes grouped by those four headings.`,
    maxSearches: settings.maxWebSearchesPerArticle,
  });
  await ctx.log(`Trend research gathered ${research.sources.length} sources`);

  const out = await structured(ctx, TopicSchema, {
    effort: "medium",
    system:
      "You are a content strategist building topical authority. Propose article topics that this specific author can credibly write, that match real search intent, and that do not duplicate existing coverage. Scores are your honest estimates: relevance = fit with the author's verified expertise; business = likelihood to attract buyers of the site's offer; competition = how winnable the query is (100 = easy). Only list sourceUrls taken from the provided source list.",
    prompt: [
      siteBrief(w),
      `Allowed categories: ${list(w.contentCategories).join(", ") || "any"}`,
      `\n# Author knowledge\n${formatKnowledge(kb)}`,
      `\n# Trend research notes\n${research.notes}`,
      `\n# Source list\n${research.sources.map((s) => `- ${s.url} — ${s.title}`).join("\n")}`,
      gscLines.length ? `\n# Search Console queries with impressions but weak rankings\n${gscLines.join("\n")}` : "",
      `\n# Already covered (do not duplicate intent)\n${[...existing.map((e) => `${e.title} [${e.targetKeyword}]`), ...existingTopics.map((t) => `${t.title} [${t.primaryKeyword}]`)].join("\n") || "(none)"}`,
      `\nPropose 8 topics${theme ? ` focused on: ${theme}` : ""}.`,
    ].join("\n"),
  });

  const countries = list(w.targetCountries);
  const { source, volumes } = await keywordVolumes(out.topics.map((t) => t.primaryKeyword), countries);
  const gscDemand = new Map(gscQueries.map((q) => [q.keyword.toLowerCase(), q._sum.impressions ?? 0]));
  const sourceUrls = new Set(research.sources.map((s) => s.url));
  const clusters = new Map<string, number>();
  for (const e of existing) if (e.cluster) clusters.set(e.cluster, (clusters.get(e.cluster) ?? 0) + 1);

  let created = 0;
  for (const t of out.topics) {
    const dup = [...existing.map((e) => `${e.title} ${e.targetKeyword}`), ...existingTopics.map((e) => `${e.title} ${e.primaryKeyword}`)].some(
      (x) => jaccard(x, `${t.title} ${t.primaryKeyword}`) > 0.55,
    );
    if (dup) continue;
    const kwKey = t.primaryKeyword.toLowerCase();
    const demand = volumes.get(kwKey) ?? null;
    const gsc = gscDemand.get(kwKey);
    const score = opportunity(t, demand, clusters.get(t.cluster) ?? 0);
    await db.topic.create({
      data: {
        websiteId,
        title: t.title,
        primaryKeyword: t.primaryKeyword,
        secondaryKeywords: t.secondaryKeywords,
        intent: t.intent,
        format: t.format,
        cluster: t.cluster,
        category: t.category,
        demandEstimate: demand ?? (gsc != null ? Math.round(gsc * (30 / 28)) : null),
        demandSource: demand != null ? source : gsc != null ? "gsc_impressions" : "unknown",
        difficulty: null,
        relevanceScore: t.relevanceScore,
        businessScore: t.businessScore,
        competitionScore: t.competitionScore,
        opportunityScore: score,
        priority: score >= 75 ? "high" : score >= 55 ? "medium" : "low",
        rationale: t.rationale,
        sources: research.sources.filter((s) => t.sourceUrls.includes(s.url) && sourceUrls.has(s.url)).map((s) => ({ url: s.url, title: s.title })),
      },
    });
    existingTopics.push({ title: t.title, primaryKeyword: t.primaryKeyword });
    created++;
  }
  return { summary: `Discovered ${created} new topics for ${w.domain}${theme ? ` (${theme})` : ""}`, output: { created } };
}

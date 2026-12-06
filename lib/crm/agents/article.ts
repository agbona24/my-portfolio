import { z } from "zod";
import type { Article, Job, Website } from "@prisma/client";
import { db } from "../db";
import { sha1 } from "../crypto";
import { structured, webResearch } from "../llm";
import { getSettings } from "../settings";
import { enqueue } from "../queue";
import { formatKnowledge, retrieveKnowledge } from "../knowledge";
import { markdownToSections, sectionsToMarkdown, slugify, wordCount, type Faq } from "../content";
import { buildSchema, jaccard, pickInternalLinks, seoAudit } from "../seo";
import { publishArticle } from "../publishing";
import { siteBrief } from "./topics";
import { SkipRun, type RunContext } from "./run";

// ---------- pipeline.slot: pick a topic and start an article ----------

export async function runSlot(ctx: RunContext, p: { websiteId: string; slotKey: string; theme?: string; retry?: number }) {
  const w = await db.website.findUniqueOrThrow({ where: { id: p.websiteId } });
  if (w.status !== "ACTIVE") throw new SkipRun(`${w.domain} is not active`);
  if (await db.article.findUnique({ where: { slotKey: p.slotKey } })) throw new SkipRun("Slot already filled");

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const today = await db.article.count({ where: { websiteId: w.id, slotKey: { not: null }, createdAt: { gte: startOfDay } } });
  if (today >= w.articlesPerDay) throw new SkipRun(`Daily article limit (${w.articlesPerDay}) reached for ${w.domain}`);

  // Approved topics first. Outside MANUAL mode, high-scoring suggestions may be used directly.
  const statuses = w.autonomyMode === "MANUAL" ? (["APPROVED"] as const) : (["APPROVED", "SUGGESTED"] as const);
  const candidates = await db.topic.findMany({
    where: { websiteId: w.id, status: { in: [...statuses] }, ...(w.autonomyMode === "MANUAL" ? {} : { OR: [{ status: "APPROVED" }, { opportunityScore: { gte: 60 } }] }) },
    orderBy: { opportunityScore: "desc" },
    take: 20,
  });
  // Approved topics always outrank suggestions, then by opportunity score.
  candidates.sort((x, y) => Number(y.status === "APPROVED") - Number(x.status === "APPROVED") || y.opportunityScore - x.opportunityScore);
  const themed = p.theme ? candidates.find((t) => jaccard(`${t.title} ${t.cluster} ${t.category}`, p.theme!) > 0.05) : undefined;
  const topic = themed ?? candidates[0];

  if (!topic) {
    if ((p.retry ?? 0) >= 1) throw new SkipRun(`No usable topic for ${w.domain}; approve topics in Topic Intelligence`);
    await enqueue("topics.discover", { websiteId: w.id, theme: p.theme }, { websiteId: w.id, idempotencyKey: `discover:${p.slotKey}` });
    await enqueue("pipeline.slot", { ...p, retry: 1 }, { websiteId: w.id, runAt: new Date(Date.now() + 15 * 60_000), idempotencyKey: `${p.slotKey}:retry` });
    return { summary: `No topic ready for ${w.domain}; queued discovery and will retry in 15 min` };
  }

  let slug = slugify(topic.title);
  for (let i = 2; await db.article.findUnique({ where: { websiteId_slug: { websiteId: w.id, slug } } }); i++) slug = `${slugify(topic.title)}-${i}`;

  const article = await db.article.create({
    data: {
      websiteId: w.id,
      topicId: topic.id,
      title: topic.title,
      slug,
      category: topic.category,
      targetKeyword: topic.primaryKeyword,
      intent: topic.intent,
      cluster: topic.cluster,
      author: w.authorName,
      status: "RESEARCHING",
      slotKey: p.slotKey,
      idempotencyKey: sha1(`${w.id}:${slug}`),
    },
  });
  await db.topic.update({ where: { id: topic.id }, data: { status: "USED" } });
  await enqueue("article.research", { articleId: article.id }, { websiteId: w.id, idempotencyKey: `research:${article.id}` });
  return { summary: `Started “${topic.title}” for ${w.domain}`, output: { articleId: article.id } };
}

// ---------- article.research ----------

export async function runResearch(ctx: RunContext, p: { articleId: string }) {
  const a = await db.article.findUniqueOrThrow({ where: { id: p.articleId }, include: { website: true, topic: true } });
  const settings = await getSettings();
  await ctx.log(`Researching “${a.title}”`);
  const res = await webResearch(ctx, {
    system:
      "You are a meticulous research assistant for a senior technology writer. Gather verifiable facts, current data and primary sources. Never state a statistic without its source. Note disagreements between sources.",
    prompt: `${siteBrief(a.website)}\n\nArticle: ${a.title}\nTarget keyword: ${a.targetKeyword}\nIntent: ${a.intent}\nFormat: ${a.topic?.format ?? "guide"}\n\nResearch:\n1. Key facts, definitions and current data points (each with its source).\n2. What the top-ranking pages for the keyword cover, and what they miss or get wrong (content gaps).\n3. Practical implementation details, tools and pitfalls.\n4. Region-specific context for: ${(a.website.targetCountries as string[]).join(", ") || "global"}.\n5. Questions people also ask.\nReturn structured notes under those headings.`,
    maxSearches: settings.maxWebSearchesPerArticle,
  });
  await db.$transaction([
    db.researchSource.deleteMany({ where: { articleId: a.id } }),
    db.researchSource.createMany({
      data: res.sources.map((s) => ({ articleId: a.id, url: s.url.slice(0, 1024), title: s.title?.slice(0, 512), excerpt: s.citedText })),
    }),
    db.article.update({ where: { id: a.id }, data: { researchNotes: res.notes } }),
  ]);
  await enqueue("article.write", { articleId: a.id }, { websiteId: a.websiteId, idempotencyKey: `write:${a.id}` });
  return { summary: `Researched “${a.title}”: ${res.sources.length} sources` };
}

// ---------- article.write ----------

const ArticleSchema = z.object({
  title: z.string(),
  seoTitle: z.string(),
  metaDescription: z.string(),
  excerpt: z.string(),
  sections: z.array(z.object({ heading: z.string(), paragraphs: z.array(z.string()), bullets: z.array(z.string()) })),
  faqs: z.array(z.object({ question: z.string(), answer: z.string() })),
  claims: z.array(
    z.object({
      claim: z.string(),
      support: z.enum(["source", "knowledge_base", "general_knowledge", "opinion", "hypothetical_example"]),
      reference: z.string(),
    }),
  ),
});

export async function runWrite(ctx: RunContext, p: { articleId: string }) {
  const a = await db.article.findUniqueOrThrow({ where: { id: p.articleId }, include: { website: true, topic: true, sources: true } });
  const kb = await retrieveKnowledge(`${a.title} ${a.targetKeyword} ${a.cluster ?? ""}`);
  const w = a.website;
  await ctx.log(`Writing “${a.title}”`);
  const out = await structured(ctx, ArticleSchema, {
    effort: "medium",
    maxTokens: 20000,
    system: [
      `You write for ${w.name} as ${w.authorName}. Voice: ${w.brandVoice}`,
      "Write like an experienced practitioner explaining to a smart reader: concrete, specific, opinionated where warranted, no filler.",
      "Hard rules:",
      "- Open with a direct answer to the search query in the first section (answer-first, quotable in 2–3 sentences).",
      "- Never invent statistics, client results, awards, testimonials, years of experience or achievements.",
      "- First-person experience is allowed ONLY when backed by a knowledge-base entry that is VERIFIED or an APPROVED_CLAIM. Mark such claims support=knowledge_base with reference = the KB id.",
      "- Every factual claim that relies on research must use support=source with reference = an exact URL from the source list. You may link those URLs inline as [text](url). Do not use any other URL.",
      "- Label illustrative scenarios clearly as hypothetical examples in the text, and use support=hypothetical_example.",
      "- Never mention anything listed under Restricted Information, client names that are not in the knowledge base, or private customer data.",
      "- No generic intros ('In today's fast-paced world…'), no 'In conclusion'. Vary sentence rhythm. Avoid keyword stuffing.",
      "- seoTitle ≤ 60 characters and includes the target keyword naturally. metaDescription 120–155 characters.",
      "- 5–9 H2 sections; paragraphs of 2–4 sentences; bullets only where a list genuinely helps (else empty array).",
      "- 4–6 FAQs answering real follow-up questions concisely.",
      "- Length: let the topic decide; substantial guides typically 1,200–2,000 words.",
    ].join("\n"),
    prompt: [
      siteBrief(w),
      `\nArticle title (you may refine): ${a.title}\nTarget keyword: ${a.targetKeyword}\nIntent: ${a.intent}\nFormat: ${a.topic?.format ?? "guide"}\nCluster: ${a.cluster ?? "-"}`,
      a.topic?.rationale ? `Angle / why this topic: ${a.topic.rationale}` : "",
      w.ctaLabel ? `Close with a natural, non-pushy pointer to: ${w.ctaLabel}${w.ctaUrl ? ` (${w.ctaUrl})` : ""}` : "",
      `\n# Knowledge base\n${formatKnowledge(kb)}`,
      `\n# Research notes\n${a.researchNotes ?? "(none)"}`,
      `\n# Source list (the only URLs you may cite)\n${a.sources.map((s) => `- ${s.url} — ${s.title ?? ""}${s.excerpt ? `\n  excerpt: ${s.excerpt.slice(0, 400)}` : ""}`).join("\n") || "(none — avoid specific factual claims that need citations)"}`,
    ].join("\n"),
  });

  const sections = out.sections.map((s) => ({ heading: s.heading, paragraphs: s.paragraphs, bullets: s.bullets.length ? s.bullets : undefined }));
  const content = sectionsToMarkdown(sections);
  await db.$transaction([
    db.article.update({
      where: { id: a.id },
      data: {
        title: out.title,
        seoTitle: out.seoTitle,
        metaDescription: out.metaDescription,
        excerpt: out.excerpt,
        content,
        faqs: out.faqs,
        claims: out.claims,
        wordCount: wordCount(content),
        status: "DRAFT",
      },
    }),
    db.articleRevision.create({ data: { articleId: a.id, title: out.title, content, note: "Initial draft", createdBy: "writer" } }),
  ]);
  await enqueue("article.optimize", { articleId: a.id }, { websiteId: a.websiteId, idempotencyKey: `optimize:${a.id}` });
  return { summary: `Drafted “${out.title}” (${wordCount(content)} words)` };
}

// ---------- article.optimize (SEO + GEO + internal linking) ----------

export async function runOptimize(ctx: RunContext, p: { articleId: string; requeueGate?: boolean }) {
  const a = await db.article.findUniqueOrThrow({ where: { id: p.articleId }, include: { website: true } });
  const published = await db.article.findMany({
    where: { websiteId: a.websiteId, status: "PUBLISHED", id: { not: a.id } },
    select: { id: true, title: true, targetKeyword: true, cluster: true, publishedUrl: true, excerpt: true },
  });
  const links = pickInternalLinks(a, published);
  let content = a.content ?? "";
  // Replace any previous related-reading block so re-optimising doesn't stack them.
  content = content.replace(/\n\n## Related reading[\s\S]*?(?=\n\n## |$)/, "");
  if (links.length) content += `\n\n## Related reading\n\n${links.map((l) => `- [${l.anchor}](${l.url})`).join("\n")}`;

  const audit = seoAudit({ ...a, content });
  const url = a.publishedUrl ?? `https://${a.website.domain}/blog/${a.slug}`;
  const schema = buildSchema({ ...a, content, wordCount: audit.words }, a.website, url);
  await db.article.update({
    where: { id: a.id },
    data: { content, internalLinks: links, seoScore: audit.score, schemaJson: schema as object, wordCount: audit.words, gateReport: { seo: audit.findings } as object },
  });
  if (links.length) await ctx.log(`Added ${links.length} internal links to “${a.title}”`);
  if (p.requeueGate !== false) await enqueue("article.gate", { articleId: a.id }, { websiteId: a.websiteId, idempotencyKey: `gate:${a.id}:${Date.now()}` });
  return { summary: `Optimised “${a.title}”: SEO score ${audit.score}` };
}

// ---------- article.gate (quality & safety) ----------

const ReviewSchema = z.object({
  qualityScore: z.number().int().min(0).max(100),
  factualRisk: z.enum(["low", "medium", "high"]),
  ymyl: z.boolean(),
  ymylArea: z.string(),
  confidentialityRisk: z.boolean(),
  unsupportedClaims: z.array(z.string()),
  genericPassages: z.array(z.string()),
  issues: z.array(z.string()),
  verdict: z.enum(["pass", "needs_review"]),
});

export interface GateCheck {
  check: string;
  ok: boolean;
  detail: string;
}

export async function runGate(ctx: RunContext, p: { articleId: string }) {
  const a = await db.article.findUniqueOrThrow({ where: { id: p.articleId }, include: { website: true, sources: true } });
  const w = a.website;
  const content = a.content ?? "";
  const kb = await retrieveKnowledge(`${a.title} ${a.targetKeyword}`);
  const kbIds = new Map([...kb.governance, ...kb.relevant].map((e) => [e.id, e]));
  const sourceUrls = new Set(a.sources.map((s) => s.url));
  const claims = (a.claims as { claim: string; support: string; reference: string }[] | null) ?? [];
  const internalUrls = new Set(((a.internalLinks as { url: string }[] | null) ?? []).map((l) => l.url));

  const linkedUrls = [...content.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)].map((m) => m[1]);
  const foreignLinks = linkedUrls.filter((u) => !sourceUrls.has(u) && !internalUrls.has(u) && !(w.ctaUrl && u === w.ctaUrl));
  const badSourceClaims = claims.filter((c) => c.support === "source" && !sourceUrls.has(c.reference));
  const badKbClaims = claims.filter((c) => {
    if (c.support !== "knowledge_base") return false;
    const e = kbIds.get(c.reference.replace(/^KB:/, ""));
    return !e || !(e.verified || e.kind === "APPROVED_CLAIM");
  });
  const lc = content.toLowerCase();
  const restrictedHits = kb.restrictedTerms.filter((t) => t && lc.includes(t.toLowerCase()));
  const siblings = await db.article.findMany({
    where: { websiteId: w.id, id: { not: a.id }, status: { notIn: ["REJECTED", "FAILED"] } },
    select: { title: true, targetKeyword: true },
  });
  const cannibal = siblings.find(
    (s) => (s.targetKeyword && a.targetKeyword && s.targetKeyword.toLowerCase() === a.targetKeyword.toLowerCase()) || jaccard(s.title, a.title) > 0.6,
  );

  const checks: GateCheck[] = [
    { check: "Length", ok: a.wordCount >= 700, detail: `${a.wordCount} words` },
    { check: "SEO score ≥ 65", ok: (a.seoScore ?? 0) >= 65, detail: `${a.seoScore ?? 0}` },
    { check: "Only researched URLs linked", ok: foreignLinks.length === 0, detail: foreignLinks.length ? foreignLinks.join(", ") : "OK" },
    { check: "Source claims map to research", ok: badSourceClaims.length === 0, detail: badSourceClaims.length ? badSourceClaims.map((c) => c.claim).join(" | ") : `${claims.filter((c) => c.support === "source").length} cited` },
    { check: "Personal claims verified in KB", ok: badKbClaims.length === 0, detail: badKbClaims.length ? badKbClaims.map((c) => c.claim).join(" | ") : "OK" },
    { check: "No restricted information", ok: restrictedHits.length === 0, detail: restrictedHits.length ? restrictedHits.join(", ") : "OK" },
    { check: "No intent cannibalisation", ok: !cannibal, detail: cannibal ? `Overlaps “${cannibal.title}”` : "OK" },
  ];

  const review = await structured(ctx, ReviewSchema, {
    effort: "high",
    system:
      "You are a strict editor and fact-checker. Judge whether this article is safe to publish automatically under the author's name. Flag: claims not supported by the provided sources or knowledge base; legal, financial or medical advice (YMYL); any confidential client or customer information; generic AI-sounding filler; factual errors you are confident about. qualityScore reflects usefulness, originality and expertise for the target reader (75+ = publishable as is). verdict = pass only if there are no material issues.",
    prompt: [
      `# Governance\n${formatKnowledge({ ...kb, relevant: [] })}`,
      `# Relevant knowledge\n${kb.relevant.map((e) => `[KB:${e.id}] ${e.verified ? "VERIFIED" : "unverified"} ${e.title}: ${e.body.slice(0, 500)}`).join("\n")}`,
      `# Sources\n${a.sources.map((s) => `- ${s.url}: ${s.excerpt?.slice(0, 500) ?? s.title ?? ""}`).join("\n")}`,
      `# Claims map\n${JSON.stringify(claims)}`,
      `# Article\nTitle: ${a.title}\nKeyword: ${a.targetKeyword}\n\n${content}\n\nFAQs:\n${((a.faqs as Faq[] | null) ?? []).map((f) => `Q: ${f.question}\nA: ${f.answer}`).join("\n")}`,
    ].join("\n\n"),
  });

  checks.push(
    { check: "Editorial quality ≥ 75", ok: review.qualityScore >= 75, detail: `${review.qualityScore}` },
    { check: "Low factual risk", ok: review.factualRisk === "low", detail: review.factualRisk },
    { check: "Not legal/financial/medical advice", ok: !review.ymyl, detail: review.ymyl ? review.ymylArea : "OK" },
    { check: "No confidential information", ok: !review.confidentialityRisk, detail: review.confidentialityRisk ? "Possible" : "OK" },
    { check: "Reviewer verdict", ok: review.verdict === "pass", detail: review.verdict },
  );
  const passed = checks.every((c) => c.ok);

  const canAuto =
    passed &&
    w.status === "ACTIVE" &&
    w.domainVerified &&
    w.publishTarget !== "NONE" &&
    (w.autonomyMode === "FULL_AUTONOMOUS" ||
      (w.autonomyMode === "SEMI_AUTONOMOUS" && (w.autoPublishCategories as string[]).map((c) => c.toLowerCase()).includes((a.category ?? "").toLowerCase())));

  const reasons = !passed
    ? "Failed quality/safety checks"
    : !canAuto
      ? w.autonomyMode === "MANUAL"
        ? "Website is in MANUAL mode"
        : !w.domainVerified || w.publishTarget === "NONE" || w.status !== "ACTIVE"
          ? "Website publishing is not verified/enabled"
          : "Category not enabled for auto-publish"
      : "Auto-approved";

  const prev = (a.gateReport as Record<string, unknown> | null) ?? {};
  await db.article.update({
    where: { id: a.id },
    data: {
      qualityScore: review.qualityScore,
      gateReport: { ...prev, checks, review, passed, decision: reasons, at: new Date().toISOString() } as object,
      status: canAuto ? "APPROVED" : "PENDING_APPROVAL",
    },
  });
  if (canAuto) await enqueue("article.publish", { articleId: a.id }, { websiteId: w.id, idempotencyKey: `publish:${a.id}` });
  return { summary: `${passed ? "Passed" : "Held"} “${a.title}” — ${reasons}`, output: { passed, autoPublish: canAuto } };
}

// ---------- article.publish ----------

export async function runPublish(ctx: RunContext, p: { articleId: string }, job: Job) {
  // Claim: only one worker can move an article into PUBLISHING.
  const claimed = await db.article.updateMany({
    where: { id: p.articleId, status: { in: ["APPROVED", "SCHEDULED", "FAILED"] } },
    data: { status: "PUBLISHING" },
  });
  const a = (await db.article.findUniqueOrThrow({ where: { id: p.articleId }, include: { website: true } })) as Article & { website: Website };
  if (claimed.count === 0) {
    if (a.status === "PUBLISHED") throw new SkipRun(`“${a.title}” is already published`);
    throw new SkipRun(`“${a.title}” is ${a.status}, not approved for publishing`);
  }
  await ctx.log(`Publishing “${a.title}” to ${a.website.domain}`);
  try {
    const res = await publishArticle(a, a.website);
    const publishedAt = new Date();
    const schema = buildSchema({ ...a, publishedAt }, a.website, res.url);
    await db.article.update({
      where: { id: a.id },
      data: { status: "PUBLISHED", publishedAt, publishedUrl: res.url, externalId: res.externalId, schemaJson: schema as object, lastError: null },
    });
    return { summary: `Published “${a.title}” → ${res.url}`, output: { url: res.url } };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const final = job.attempts >= job.maxAttempts;
    await db.article.update({ where: { id: a.id }, data: { status: final ? "FAILED" : "APPROVED", lastError: msg } });
    throw e;
  }
}

/** Re-split edited markdown and recompute scores without calling the model. */
export function rescore(a: Article) {
  const sections = markdownToSections(a.content ?? "");
  return { sections, ...seoAudit(a) };
}

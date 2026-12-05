import type { Article, Website } from "@prisma/client";
import { markdownToSections, wordCount, type Faq } from "./content";

export interface Finding {
  check: string;
  ok: boolean;
  detail: string;
  weight: number;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();

/** Deterministic on-page SEO + GEO checks. Score = weighted share of passing checks. */
export function seoAudit(a: Pick<Article, "title" | "seoTitle" | "metaDescription" | "slug" | "content" | "targetKeyword" | "faqs" | "excerpt">) {
  const kw = norm(a.targetKeyword ?? "");
  const kwWords = kw.split(" ").filter((w) => w.length > 2);
  const has = (text: string | null | undefined) => {
    const t = norm(text ?? "");
    return kw ? t.includes(kw) || (kwWords.length > 1 && kwWords.filter((w) => t.includes(w)).length / kwWords.length >= 0.75) : false;
  };
  const md = a.content ?? "";
  const sections = markdownToSections(md);
  const words = wordCount(md);
  const faqs = (a.faqs as Faq[] | null) ?? [];
  const firstPara = sections[0]?.paragraphs[0] ?? "";
  const seoTitle = a.seoTitle ?? a.title;
  const meta = a.metaDescription ?? "";
  const kwCount = kw ? (norm(md).match(new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "g")) ?? []).length : 0;
  const density = words ? (kwCount * Math.max(1, kwWords.length)) / words : 0;
  const externalLinks = (md.match(/\]\(https?:\/\//g) ?? []).length;

  const findings: Finding[] = [
    { check: "SEO title length", ok: seoTitle.length >= 30 && seoTitle.length <= 62, detail: `${seoTitle.length} chars (aim 30–62)`, weight: 10 },
    { check: "Keyword in SEO title", ok: has(seoTitle), detail: has(seoTitle) ? "Present" : `“${a.targetKeyword}” not in title`, weight: 12 },
    { check: "Meta description length", ok: meta.length >= 110 && meta.length <= 160, detail: `${meta.length} chars (aim 110–160)`, weight: 8 },
    { check: "Keyword in meta description", ok: has(meta), detail: has(meta) ? "Present" : "Missing", weight: 6 },
    { check: "Slug", ok: /^[a-z0-9-]{3,80}$/.test(a.slug) && a.slug.split("-").length <= 10, detail: a.slug, weight: 5 },
    { check: "Answer-first opening", ok: firstPara.length >= 120 && has(`${sections[0]?.heading} ${firstPara}`), detail: "First section should directly answer the query and mention the keyword", weight: 10 },
    { check: "Heading structure", ok: sections.length >= 4, detail: `${sections.length} H2 sections (aim ≥ 4)`, weight: 8 },
    { check: "Keyword in a subheading", ok: sections.some((s) => has(s.heading)), detail: "At least one H2 should reference the topic", weight: 5 },
    { check: "Length", ok: words >= 900, detail: `${words} words`, weight: 10 },
    { check: "No keyword stuffing", ok: density <= 0.025, detail: `Exact-match density ${(density * 100).toFixed(1)}%`, weight: 8 },
    { check: "FAQ section", ok: faqs.length >= 3, detail: `${faqs.length} FAQs (aim ≥ 3)`, weight: 8 },
    { check: "Authoritative references", ok: externalLinks >= 2, detail: `${externalLinks} external links`, weight: 6 },
    { check: "Excerpt", ok: (a.excerpt ?? "").length >= 80, detail: `${(a.excerpt ?? "").length} chars`, weight: 4 },
  ];
  const total = findings.reduce((s, f) => s + f.weight, 0);
  const score = Math.round((findings.filter((f) => f.ok).reduce((s, f) => s + f.weight, 0) / total) * 100);
  return { score, findings, words };
}

/** BlogPosting + FAQPage + author Person JSON-LD for GEO/AEO. */
export function buildSchema(a: Article, w: Website, url: string) {
  const faqs = (a.faqs as Faq[] | null) ?? [];
  const graph: Record<string, unknown>[] = [
    {
      "@type": "BlogPosting",
      "@id": `${url}#article`,
      headline: a.seoTitle ?? a.title,
      description: a.metaDescription ?? a.excerpt,
      url,
      mainEntityOfPage: url,
      datePublished: (a.publishedAt ?? new Date()).toISOString(),
      dateModified: new Date().toISOString(),
      keywords: a.targetKeyword,
      articleSection: a.category,
      wordCount: a.wordCount,
      inLanguage: "en",
      author: { "@type": "Person", name: w.authorName, description: w.authorBio, url: `https://${w.domain}` },
      publisher: { "@type": "Organization", name: w.name, url: `https://${w.domain}` },
    },
  ];
  if (faqs.length) {
    graph.push({
      "@type": "FAQPage",
      mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
    });
  }
  return { "@context": "https://schema.org", "@graph": graph };
}

const tok = (s: string) => new Set(norm(s).split(" ").filter((w) => w.length > 3));
export function jaccard(a: string, b: string) {
  const A = tok(a);
  const B = tok(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / (A.size + B.size - inter);
}

/** Pick up to `max` related published articles on the same site. */
export function pickInternalLinks(
  article: Pick<Article, "id" | "title" | "targetKeyword" | "cluster" | "content">,
  candidates: Pick<Article, "id" | "title" | "targetKeyword" | "cluster" | "publishedUrl" | "excerpt">[],
  max = 5,
) {
  const subject = `${article.title} ${article.targetKeyword ?? ""} ${(article.content ?? "").slice(0, 3000)}`;
  return candidates
    .filter((c) => c.id !== article.id && c.publishedUrl)
    .map((c) => ({
      c,
      s: jaccard(subject, `${c.title} ${c.targetKeyword ?? ""} ${c.excerpt ?? ""}`) + (c.cluster && c.cluster === article.cluster ? 0.15 : 0),
    }))
    .filter((x) => x.s >= 0.06)
    .sort((a, b) => b.s - a.s)
    .slice(0, max)
    .map((x) => ({ anchor: x.c.title, url: x.c.publishedUrl as string }));
}

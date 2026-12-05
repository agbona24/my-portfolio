import { parse } from "node-html-parser";
import { db } from "../db";
import { getCredentials } from "../integrations/store";
import type { RunContext } from "./run";

const UA = "AIVisibilityEngine-Audit/1.0 (+site owner audit)";
const MAX_PAGES = 150;
const CONCURRENCY = 4;

interface Issue {
  url: string;
  type: string;
  severity: "critical" | "warning" | "notice";
  detail: string;
  proposedFix: string;
  destructive?: boolean;
}

async function get(url: string, method: "GET" | "HEAD" = "GET") {
  try {
    const res = await fetch(url, { method, redirect: "manual", headers: { "User-Agent": UA }, signal: AbortSignal.timeout(15000) });
    return res;
  } catch {
    return null;
  }
}

async function pool<T>(items: T[], n: number, fn: (t: T) => Promise<void>) {
  const q = [...items];
  await Promise.all(Array.from({ length: n }, async () => {
    while (q.length) await fn(q.shift()!);
  }));
}

export async function runAudit(ctx: RunContext, p: { websiteId: string }) {
  const w = await db.website.findUniqueOrThrow({ where: { id: p.websiteId } });
  const origin = `https://${w.domain}`;
  const issues: Issue[] = [];
  const auditRunId = `audit-${Date.now()}`;
  await ctx.log(`Crawling ${w.domain}`);

  // robots.txt
  const robots = await get(`${origin}/robots.txt`);
  const robotsTxt = robots?.ok ? await robots.text() : "";
  if (!robots?.ok) issues.push({ url: `${origin}/robots.txt`, type: "robots_missing", severity: "warning", detail: `robots.txt returned ${robots?.status ?? "no response"}`, proposedFix: "Serve a robots.txt that allows crawling and references the sitemap." });
  else {
    if (/^\s*disallow:\s*\/\s*$/im.test(robotsTxt.split(/user-agent:\s*\*/i)[1]?.split(/user-agent:/i)[0] ?? ""))
      issues.push({ url: `${origin}/robots.txt`, type: "robots_blocks_all", severity: "critical", detail: "robots.txt disallows all crawling for *", proposedFix: "Remove `Disallow: /` for User-agent: *.", destructive: true });
    if (!/sitemap:/i.test(robotsTxt)) issues.push({ url: `${origin}/robots.txt`, type: "robots_no_sitemap", severity: "notice", detail: "robots.txt does not reference a sitemap", proposedFix: `Add "Sitemap: ${origin}/sitemap.xml".` });
  }

  // sitemap
  const sitemapUrl = robotsTxt.match(/sitemap:\s*(\S+)/i)?.[1] ?? `${origin}/sitemap.xml`;
  const sm = await get(sitemapUrl);
  let urls: string[] = [];
  if (sm?.ok) {
    const xml = await sm.text();
    urls = [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => m[1]);
    // Sitemap index: expand one level.
    if (/<sitemapindex/i.test(xml)) {
      const children = urls;
      urls = [];
      for (const c of children.slice(0, 10)) {
        const r = await get(c);
        if (r?.ok) urls.push(...[...(await r.text()).matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => m[1]));
      }
    }
  } else {
    issues.push({ url: sitemapUrl, type: "sitemap_missing", severity: "warning", detail: `Sitemap returned ${sm?.status ?? "no response"}`, proposedFix: "Publish an XML sitemap listing every indexable URL." });
  }
  const inSitemap = new Set(urls.map((u) => u.replace(/\/$/, "")));
  if (!urls.length) urls = [origin];
  urls = [...new Set(urls)].slice(0, MAX_PAGES);

  const titles = new Map<string, string[]>();
  const descs = new Map<string, string[]>();
  const linkedInternally = new Set<string>();
  const internalLinks = new Set<string>();
  let crawled = 0;

  await pool(urls, CONCURRENCY, async (url) => {
    const res = await get(url);
    crawled++;
    if (!res) return void issues.push({ url, type: "unreachable", severity: "critical", detail: "No response (timeout or DNS)", proposedFix: "Check hosting and DNS for this URL." });
    if (res.status >= 300 && res.status < 400) {
      return void issues.push({ url, type: "sitemap_redirect", severity: "warning", detail: `Sitemap URL redirects (${res.status}) to ${res.headers.get("location")}`, proposedFix: "List the final destination URL in the sitemap instead of the redirecting one." });
    }
    if (res.status >= 400) return void issues.push({ url, type: "http_error", severity: "critical", detail: `HTTP ${res.status}`, proposedFix: "Restore the page or remove it from the sitemap and redirect it." });
    if (!(res.headers.get("content-type") ?? "").includes("html")) return;

    const html = parse(await res.text());
    const title = html.querySelector("title")?.text.trim() ?? "";
    const desc = html.querySelector('meta[name="description"]')?.getAttribute("content")?.trim() ?? "";
    const canonical = html.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? "";
    const robotsMeta = html.querySelector('meta[name="robots"]')?.getAttribute("content") ?? "";
    const h1s = html.querySelectorAll("h1");
    const ld = html.querySelectorAll('script[type="application/ld+json"]');
    const imgsNoAlt = html.querySelectorAll("img").filter((i) => !i.hasAttribute("alt"));
    const viewport = html.querySelector('meta[name="viewport"]');

    if (!title) issues.push({ url, type: "missing_title", severity: "critical", detail: "No <title>", proposedFix: "Add a unique, descriptive title (30–60 characters)." });
    else {
      titles.set(title, [...(titles.get(title) ?? []), url]);
      if (title.length > 65) issues.push({ url, type: "long_title", severity: "notice", detail: `Title is ${title.length} characters`, proposedFix: "Shorten to ≤ 60 characters so it isn't truncated in results." });
    }
    if (!desc) issues.push({ url, type: "missing_meta_description", severity: "warning", detail: "No meta description", proposedFix: "Add a 120–155 character description that answers the page's main query." });
    else descs.set(desc, [...(descs.get(desc) ?? []), url]);
    if (h1s.length === 0) issues.push({ url, type: "missing_h1", severity: "warning", detail: "No <h1>", proposedFix: "Add one H1 stating the page's topic." });
    if (h1s.length > 1) issues.push({ url, type: "multiple_h1", severity: "notice", detail: `${h1s.length} H1 elements`, proposedFix: "Use a single H1; demote the others to H2." });
    if (!canonical) issues.push({ url, type: "missing_canonical", severity: "notice", detail: "No canonical link", proposedFix: "Add a self-referencing canonical URL." });
    else {
      const abs = new URL(canonical, url).href.replace(/\/$/, "");
      if (abs !== url.replace(/\/$/, "")) issues.push({ url, type: "canonical_mismatch", severity: "warning", detail: `Canonical points to ${abs}`, proposedFix: "Confirm this page should consolidate to the canonical target; otherwise make it self-referencing." });
    }
    if (/noindex/i.test(robotsMeta) && inSitemap.has(url.replace(/\/$/, ""))) issues.push({ url, type: "noindex_in_sitemap", severity: "critical", detail: "Page is noindex but listed in the sitemap", proposedFix: "Either remove noindex or remove the URL from the sitemap.", destructive: true });
    if (ld.length === 0) issues.push({ url, type: "missing_schema", severity: "notice", detail: "No JSON-LD structured data", proposedFix: "Add relevant schema (Article/BlogPosting, FAQPage, Organization/Person)." });
    else for (const s of ld) {
      try { JSON.parse(s.text); } catch { issues.push({ url, type: "invalid_schema", severity: "warning", detail: "JSON-LD block does not parse", proposedFix: "Fix the JSON syntax in the structured data block." }); }
    }
    if (imgsNoAlt.length) issues.push({ url, type: "img_missing_alt", severity: "notice", detail: `${imgsNoAlt.length} images without alt`, proposedFix: "Add descriptive alt text (empty alt for decorative images)." });
    if (!viewport) issues.push({ url, type: "mobile_viewport", severity: "warning", detail: "No responsive viewport meta tag", proposedFix: 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.' });

    for (const a of html.querySelectorAll("a[href]")) {
      try {
        const u = new URL(a.getAttribute("href")!, url);
        if (u.hostname.replace(/^www\./, "") === w.domain.replace(/^www\./, "") && /^https?:$/.test(u.protocol)) {
          u.hash = "";
          const clean = u.href.replace(/\/$/, "");
          internalLinks.add(clean);
          if (clean !== url.replace(/\/$/, "")) linkedInternally.add(clean);
        }
      } catch {}
    }
  });

  for (const [t, us] of titles) if (us.length > 1) for (const u of us) issues.push({ url: u, type: "duplicate_title", severity: "warning", detail: `Title shared by ${us.length} pages: “${t.slice(0, 80)}”`, proposedFix: "Give each page a unique title targeting its own query." });
  for (const [, us] of descs) if (us.length > 1) for (const u of us) issues.push({ url: u, type: "duplicate_meta_description", severity: "notice", detail: `Description shared by ${us.length} pages`, proposedFix: "Write a unique description per page." });
  for (const u of inSitemap) if (!linkedInternally.has(u) && u !== origin) issues.push({ url: u, type: "orphan_page", severity: "warning", detail: "In sitemap but no internal links point to it (among crawled pages)", proposedFix: "Link to it from related articles or a hub page." });

  // Broken internal links not in the sitemap (HEAD, capped).
  const toCheck = [...internalLinks].filter((u) => !inSitemap.has(u)).slice(0, 100);
  await pool(toCheck, CONCURRENCY, async (u) => {
    const r = await get(u, "HEAD");
    if (r && r.status >= 400 && r.status !== 405) issues.push({ url: u, type: "broken_link", severity: "critical", detail: `Internal link returns HTTP ${r.status}`, proposedFix: "Fix the link target or add a 301 redirect." });
  });

  // Optional performance check of the homepage.
  const ps = await getCredentials("pagespeed");
  if (ps) {
    const r = await fetch(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(origin)}&strategy=mobile&category=performance&key=${ps.creds.apiKey}`);
    if (r.ok) {
      const d = (await r.json()) as { lighthouseResult?: { categories?: { performance?: { score?: number } } } };
      const score = Math.round((d.lighthouseResult?.categories?.performance?.score ?? 0) * 100);
      if (score < 70) issues.push({ url: origin, type: "page_speed", severity: score < 50 ? "critical" : "warning", detail: `Mobile performance score ${score}/100`, proposedFix: "Reduce JavaScript, compress images, and enable caching; see PageSpeed Insights for specifics." });
    }
  }

  await db.$transaction([
    db.auditIssue.deleteMany({ where: { websiteId: w.id, status: "OPEN", type: { not: "content_opportunity" } } }),
    db.auditIssue.createMany({ data: issues.map((i) => ({ ...i, url: i.url.slice(0, 1024), websiteId: w.id, auditRunId, destructive: i.destructive ?? false })) }),
  ]);
  const critical = issues.filter((i) => i.severity === "critical").length;
  return { summary: `Audited ${w.domain}: ${crawled} pages, ${issues.length} issues (${critical} critical)`, output: { crawled, issues: issues.length, critical } };
}

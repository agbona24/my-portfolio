import type { Article, Website } from "@prisma/client";
import type { Faq, Section } from "../content";
import type { PublishResult } from "./index";

// Publishes into a Next.js repo that uses this portfolio's typed BlogPost model:
//   content/blog/posts/<slug>.ts  +  content/blog/manifest.ts  +  public/sitemap.xml
// All three files change in ONE commit (Git Data API), so the site never builds half-updated.

const ALLOWED_CATEGORIES = [
  "case-study", "industry-vertical", "geography", "service", "cost-pricing", "comparison", "how-to",
  "ai-agents", "software-engineering", "seo-geo", "business-automation", "entrepreneurship", "insights",
];

function mapCategory(raw: string | null | undefined): string {
  const c = (raw ?? "").toLowerCase();
  if (ALLOWED_CATEGORIES.includes(c)) return c;
  if (/agent|ai\b|artificial/.test(c)) return "ai-agents";
  if (/seo|geo|aeo|search|visib/.test(c)) return "seo-geo";
  if (/saas|software|engineer|architect|develop/.test(c)) return "software-engineering";
  if (/automat|enterprise|erp|crm|business/.test(c)) return "business-automation";
  if (/entrepreneur|startup|africa|innovation|founder/.test(c)) return "entrepreneurship";
  if (/tutorial|how/.test(c)) return "how-to";
  return "insights";
}

const js = (v: unknown) => JSON.stringify(v, null, 2);

function postFile(article: Article, sections: Section[], faqs: Faq[], publishDate: string, category: string) {
  const links = ((article.internalLinks as { url: string }[] | null) ?? [])
    .map((l) => l.url.match(/\/blog\/([^/?#]+)/)?.[1])
    .filter((s): s is string => !!s);
  const post = {
    slug: article.slug,
    title: article.title,
    seoTitle: article.seoTitle ?? article.title,
    seoDescription: article.metaDescription ?? article.excerpt ?? "",
    publishDate,
    category,
    targetKeyword: article.targetKeyword ?? "",
    excerpt: article.excerpt ?? "",
    sections: sections.map((s) => (s.bullets?.length ? s : { heading: s.heading, paragraphs: s.paragraphs })),
    faqs: faqs.map((f) => ({ q: f.question, a: f.answer })),
    relatedProjectTitles: [],
    relatedKeywordSlugs: [],
    relatedPostSlugs: [...new Set(links)].slice(0, 5),
  };
  return `// Published by the AI Visibility Engine (/crm). Edit in the command centre to keep history.\nimport type { BlogPost } from "@/content/blog/types";\n\nexport const post: BlogPost = ${js(post)};\n`;
}

export async function publishToGitHub(args: {
  article: Article;
  website: Website;
  sections: Section[];
  faqs: Faq[];
  token: string;
  cfg: Record<string, string>;
}): Promise<PublishResult> {
  const { article, website, sections, faqs, token, cfg } = args;
  const repo = cfg.repo;
  if (!repo) throw new Error("Website publishing config is missing `repo` (owner/name).");
  const branch = cfg.branch || "main";
  const postsDir = cfg.postsDir || "content/blog/posts";
  const manifestPath = cfg.manifestPath || "content/blog/manifest.ts";
  const sitemapPath = cfg.sitemapPath || "public/sitemap.xml";
  const blogBase = (cfg.blogBaseUrl || `https://${website.domain}/blog`).replace(/\/$/, "");

  const gh = async <T>(path: string, init?: RequestInit): Promise<T> => {
    const res = await fetch(`https://api.github.com/repos/${repo}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
    if (!res.ok) throw new Error(`GitHub ${init?.method ?? "GET"} ${path} → ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return res.json() as Promise<T>;
  };
  const readFile = async (path: string) => {
    const f = await gh<{ content: string; encoding: string }>(`/contents/${path}?ref=${branch}`);
    return Buffer.from(f.content, "base64").toString("utf8");
  };

  const url = `${blogBase}/${article.slug}`;
  const postPath = `${postsDir}/${article.slug}.ts`;

  // Idempotency: if the post file already exists on the branch, treat as published.
  const exists = await fetch(`https://api.github.com/repos/${repo}/contents/${postPath}?ref=${branch}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
  });
  if (exists.ok) return { url, externalId: postPath };

  const publishDate = new Date().toISOString().slice(0, 10);
  const category = mapCategory(article.category);

  let manifest = await readFile(manifestPath);
  const entry = `  {\n    slug: ${JSON.stringify(article.slug)},\n    title: ${JSON.stringify(article.title)},\n    excerpt: ${JSON.stringify(article.excerpt ?? "")},\n    category: ${JSON.stringify(category)},\n    targetKeyword: ${JSON.stringify(article.targetKeyword ?? "")},\n    publishDate: ${JSON.stringify(publishDate)},\n  },\n`;
  const close = manifest.lastIndexOf("];");
  if (close === -1) throw new Error(`Could not find the closing "];" in ${manifestPath}.`);
  manifest = manifest.slice(0, close) + entry + manifest.slice(close);

  let sitemap = await readFile(sitemapPath);
  if (!sitemap.includes(`<loc>${url}</loc>`)) {
    const node = `  <url>\n    <loc>${url}</loc>\n    <lastmod>${publishDate}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.7</priority>\n  </url>\n`;
    sitemap = sitemap.replace("</urlset>", `${node}</urlset>`);
  }

  const ref = await gh<{ object: { sha: string } }>(`/git/ref/heads/${branch}`);
  const baseCommit = await gh<{ tree: { sha: string } }>(`/git/commits/${ref.object.sha}`);
  const tree = await gh<{ sha: string }>(`/git/trees`, {
    method: "POST",
    body: JSON.stringify({
      base_tree: baseCommit.tree.sha,
      tree: [
        { path: postPath, mode: "100644", type: "blob", content: postFile(article, sections, faqs, publishDate, category) },
        { path: manifestPath, mode: "100644", type: "blob", content: manifest },
        { path: sitemapPath, mode: "100644", type: "blob", content: sitemap },
      ],
    }),
  });
  const commit = await gh<{ sha: string }>(`/git/commits`, {
    method: "POST",
    body: JSON.stringify({ message: `Publish: ${article.title}\n\nVia AI Visibility Engine (article ${article.id})`, tree: tree.sha, parents: [ref.object.sha] }),
  });
  // Non-forced update: fails (and the job retries) if someone pushed in between.
  await gh(`/git/refs/heads/${branch}`, { method: "PATCH", body: JSON.stringify({ sha: commit.sha, force: false }) });
  return { url, externalId: commit.sha };
}

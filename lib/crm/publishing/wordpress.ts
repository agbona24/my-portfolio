import type { Article, Website } from "@prisma/client";
import { sectionsToHtml, type Faq, type Section } from "../content";
import type { PublishResult } from "./index";

export async function publishToWordPress(args: {
  article: Article;
  website: Website;
  sections: Section[];
  faqs: Faq[];
  creds: Record<string, string>;
  cfg: Record<string, string>;
}): Promise<PublishResult> {
  const { article, website, sections, faqs, creds, cfg } = args;
  const base = (cfg.baseUrl || `https://${website.domain}`).replace(/\/$/, "");
  const auth = `Basic ${Buffer.from(`${creds.username}:${creds.appPassword}`).toString("base64")}`;

  // Idempotency: an existing post with this slug means it was already published.
  const existing = await fetch(`${base}/wp-json/wp/v2/posts?slug=${encodeURIComponent(article.slug)}&status=publish,future,draft`, {
    headers: { Authorization: auth },
  });
  if (existing.ok) {
    const found = (await existing.json()) as { id: number; link: string }[];
    if (found.length) return { url: found[0].link, externalId: String(found[0].id) };
  }

  const schema = article.schemaJson ? `\n<script type="application/ld+json">${JSON.stringify(article.schemaJson)}</script>` : "";
  const res = await fetch(`${base}/wp-json/wp/v2/posts`, {
    method: "POST",
    headers: { Authorization: auth, "Content-Type": "application/json" },
    body: JSON.stringify({
      title: article.title,
      slug: article.slug,
      status: "publish",
      excerpt: article.excerpt ?? "",
      content: sectionsToHtml(sections, faqs) + schema,
      ...(cfg.categoryId ? { categories: [Number(cfg.categoryId)] } : {}),
    }),
  });
  if (!res.ok) throw new Error(`WordPress returned ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const post = (await res.json()) as { id: number; link: string };
  return { url: post.link, externalId: String(post.id) };
}

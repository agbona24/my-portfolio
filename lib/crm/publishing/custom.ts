import type { Article, Website } from "@prisma/client";
import { sectionsToHtml, type Faq, type Section } from "../content";
import type { PublishResult } from "./index";

export async function publishToCustomApi(args: {
  article: Article;
  website: Website;
  sections: Section[];
  faqs: Faq[];
  token: string;
  cfg: Record<string, string>;
}): Promise<PublishResult> {
  const { article, sections, faqs, token, cfg } = args;
  if (!cfg.endpoint) throw new Error("Website publishing config is missing `endpoint`.");
  const res = await fetch(cfg.endpoint, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "Idempotency-Key": article.idempotencyKey },
    body: JSON.stringify({
      id: article.id,
      slug: article.slug,
      title: article.title,
      seoTitle: article.seoTitle,
      metaDescription: article.metaDescription,
      excerpt: article.excerpt,
      category: article.category,
      targetKeyword: article.targetKeyword,
      sections,
      faqs,
      html: sectionsToHtml(sections, faqs),
      schema: article.schemaJson,
      author: article.author,
    }),
  });
  if (!res.ok) throw new Error(`Custom API returned ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = (await res.json().catch(() => ({}))) as { url?: string; id?: string };
  if (!data.url) throw new Error("Custom API must respond with JSON containing the published `url`.");
  return { url: data.url, externalId: data.id };
}

import type { Article, Website } from "@prisma/client";
import { getCredentials } from "../integrations/store";
import { markdownToSections, type Faq } from "../content";
import { publishToGitHub } from "./github";
import { publishToWordPress } from "./wordpress";
import { publishToCustomApi } from "./custom";

export interface PublishResult {
  url: string;
  externalId?: string;
}

export async function publishArticle(article: Article, website: Website): Promise<PublishResult> {
  const sections = markdownToSections(article.content ?? "");
  const faqs = (article.faqs as Faq[] | null) ?? [];
  const cfg = (website.publishConfig ?? {}) as Record<string, string>;
  switch (website.publishTarget) {
    case "GITHUB_NEXTJS": {
      const c = await getCredentials("github", website.id);
      if (!c) throw new Error("GitHub is not connected for this website.");
      return publishToGitHub({ article, website, sections, faqs, token: c.creds.token, cfg });
    }
    case "WORDPRESS": {
      const c = await getCredentials("wordpress", website.id);
      if (!c) throw new Error("WordPress is not connected for this website.");
      return publishToWordPress({ article, website, sections, faqs, creds: c.creds, cfg });
    }
    case "CUSTOM_API": {
      const c = await getCredentials("custom_api", website.id);
      if (!c) throw new Error("Custom API is not connected for this website.");
      return publishToCustomApi({ article, website, sections, faqs, token: c.creds.token, cfg });
    }
    default:
      throw new Error("This website has no publishing target configured.");
  }
}

// Every external provider: what it needs, whether it's per-website, and how to test it.
// Secrets go in `credentials` (encrypted); non-secret settings in `config`.

export type FieldDef = { key: string; label: string; secret: boolean; multiline?: boolean; placeholder?: string; help?: string };

export interface ProviderDef {
  id: string;
  name: string;
  group: "AI" | "Search & analytics" | "Research" | "Publishing" | "Distribution";
  scope: "global" | "website";
  description: string;
  fields: FieldDef[];
  docsUrl: string;
  available: boolean; // false = adapter planned for a later phase
}

export const PROVIDERS: ProviderDef[] = [
  {
    id: "anthropic",
    name: "Anthropic (Claude)",
    group: "AI",
    scope: "global",
    description: "Powers research (with live web search), writing and quality review.",
    fields: [{ key: "apiKey", label: "API key", secret: true, placeholder: "sk-ant-…" }],
    docsUrl: "https://platform.claude.com/settings/keys",
    available: true,
  },
  {
    id: "google_service_account",
    name: "Google (Search Console + GA4)",
    group: "Search & analytics",
    scope: "global",
    description:
      "One service account for all sites. Add its email as a user in each Search Console property and GA4 property, then set the property IDs on each website.",
    fields: [{ key: "serviceAccountJson", label: "Service account JSON key", secret: true, multiline: true }],
    docsUrl: "https://developers.google.com/webmaster-tools/v1/how-tos/authorizing",
    available: true,
  },
  {
    id: "bing_webmaster",
    name: "Bing Webmaster Tools",
    group: "Search & analytics",
    scope: "global",
    description: "Bing search performance and URL submission.",
    fields: [{ key: "apiKey", label: "API key", secret: true }],
    docsUrl: "https://learn.microsoft.com/en-us/bingwebmaster/getting-access",
    available: true,
  },
  {
    id: "pagespeed",
    name: "PageSpeed Insights",
    group: "Research",
    scope: "global",
    description: "Core Web Vitals and performance scores during audits (free key).",
    fields: [{ key: "apiKey", label: "API key", secret: true }],
    docsUrl: "https://developers.google.com/speed/docs/insights/v5/get-started",
    available: true,
  },
  {
    id: "dataforseo",
    name: "DataForSEO",
    group: "Research",
    scope: "global",
    description: "Real keyword search volume and difficulty. Without it, demand is shown as an AI estimate.",
    fields: [
      { key: "login", label: "Login", secret: false },
      { key: "password", label: "API password", secret: true },
    ],
    docsUrl: "https://app.dataforseo.com/api-access",
    available: true,
  },
  {
    id: "github",
    name: "GitHub (Next.js sites)",
    group: "Publishing",
    scope: "website",
    description: "Commits new posts to the site's repo; the host rebuilds on push. Fine-grained token with Contents: read & write on that repo only.",
    fields: [{ key: "token", label: "Fine-grained token", secret: true, placeholder: "github_pat_…" }],
    docsUrl: "https://github.com/settings/personal-access-tokens/new",
    available: true,
  },
  {
    id: "wordpress",
    name: "WordPress",
    group: "Publishing",
    scope: "website",
    description: "Publishes through the WordPress REST API with an application password.",
    fields: [
      { key: "username", label: "Username", secret: false },
      { key: "appPassword", label: "Application password", secret: true },
    ],
    docsUrl: "https://make.wordpress.org/core/2020/11/05/application-passwords-integration-guide/",
    available: true,
  },
  {
    id: "custom_api",
    name: "Custom publishing API",
    group: "Publishing",
    scope: "website",
    description: "POSTs the article as JSON to your endpoint with a bearer token.",
    fields: [{ key: "token", label: "Bearer token", secret: true }],
    docsUrl: "",
    available: true,
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    group: "Distribution",
    scope: "global",
    description: "Requires a LinkedIn app approved for Share on LinkedIn. Adapter arrives in Phase 5.",
    fields: [{ key: "accessToken", label: "Access token", secret: true }],
    docsUrl: "https://learn.microsoft.com/en-us/linkedin/consumer/integrations/self-serve/share-on-linkedin",
    available: false,
  },
  {
    id: "meta",
    name: "Facebook Pages (Meta Graph)",
    group: "Distribution",
    scope: "global",
    description: "Page access token with pages_manage_posts. Adapter arrives in Phase 5.",
    fields: [
      { key: "pageId", label: "Page ID", secret: false },
      { key: "pageToken", label: "Page access token", secret: true },
    ],
    docsUrl: "https://developers.facebook.com/docs/pages-api/posts",
    available: false,
  },
  {
    id: "x",
    name: "X",
    group: "Distribution",
    scope: "global",
    description: "Posting requires a paid X API tier. Adapter arrives in Phase 5.",
    fields: [{ key: "bearerToken", label: "User access token", secret: true }],
    docsUrl: "https://developer.x.com/en/portal/dashboard",
    available: false,
  },
  {
    id: "newsletter",
    name: "Newsletter (Beehiiv)",
    group: "Distribution",
    scope: "global",
    description: "Editorial summaries to subscribers. Adapter arrives in Phase 5.",
    fields: [
      { key: "publicationId", label: "Publication ID", secret: false },
      { key: "apiKey", label: "API key", secret: true },
    ],
    docsUrl: "https://developers.beehiiv.com/",
    available: false,
  },
];

export const provider = (id: string) => PROVIDERS.find((p) => p.id === id);

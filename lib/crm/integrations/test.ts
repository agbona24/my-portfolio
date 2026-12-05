import Anthropic from "@anthropic-ai/sdk";
import { googleAccessToken, GSC_SCOPE } from "./google";

export type Creds = Record<string, string>;
export interface TestContext {
  creds: Creds;
  config: Record<string, unknown>;
  website?: { domain: string; publishConfig: Record<string, string> };
}

async function expectOk(res: Response, what: string) {
  if (res.ok) return;
  let detail = "";
  try {
    detail = (await res.text()).slice(0, 300);
  } catch {}
  throw new Error(`${what} returned HTTP ${res.status}${detail ? `: ${detail}` : ""}`);
}

/** Each test makes one cheap, read-only request. Returns a human message on success. */
export const TESTS: Record<string, (ctx: TestContext) => Promise<string>> = {
  async anthropic({ creds }) {
    const client = new Anthropic({ apiKey: creds.apiKey });
    const page = await client.models.list({ limit: 1 });
    return `Connected. ${page.data.length ? `Model access confirmed (${page.data[0].id}).` : ""}`;
  },
  async google_service_account({ creds }) {
    const token = await googleAccessToken(creds.serviceAccountJson, [GSC_SCOPE]);
    const res = await fetch("https://www.googleapis.com/webmasters/v3/sites", { headers: { Authorization: `Bearer ${token}` } });
    await expectOk(res, "Search Console");
    const data = (await res.json()) as { siteEntry?: { siteUrl: string }[] };
    const sites = data.siteEntry?.map((s) => s.siteUrl) ?? [];
    return sites.length
      ? `Connected. Search Console properties visible: ${sites.join(", ")}`
      : "Authenticated, but no Search Console properties are shared with this service account yet.";
  },
  async bing_webmaster({ creds }) {
    const res = await fetch(`https://ssl.bing.com/webmaster/api.svc/json/GetUserSites?apikey=${encodeURIComponent(creds.apiKey)}`);
    await expectOk(res, "Bing Webmaster");
    const data = (await res.json()) as { d?: { Url: string }[] };
    return `Connected. ${data.d?.length ?? 0} site(s) in Bing Webmaster.`;
  },
  async pagespeed({ creds }) {
    const res = await fetch(
      `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent("https://example.com")}&strategy=mobile&category=performance&key=${encodeURIComponent(creds.apiKey)}`,
    );
    await expectOk(res, "PageSpeed Insights");
    return "Connected.";
  },
  async dataforseo({ creds }) {
    const res = await fetch("https://api.dataforseo.com/v3/appendix/user_data", {
      headers: { Authorization: `Basic ${Buffer.from(`${creds.login}:${creds.password}`).toString("base64")}` },
    });
    await expectOk(res, "DataForSEO");
    const data = (await res.json()) as { status_code?: number; status_message?: string; tasks?: { result?: { money?: { balance?: number } }[] }[] };
    if (data.status_code !== 20000) throw new Error(data.status_message ?? "DataForSEO error");
    const bal = data.tasks?.[0]?.result?.[0]?.money?.balance;
    return `Connected.${bal != null ? ` Balance: $${bal.toFixed(2)}` : ""}`;
  },
  async github({ creds, website }) {
    const repo = website?.publishConfig.repo;
    if (!repo) throw new Error("Set the repository (owner/name) in this website's publishing settings first.");
    const res = await fetch(`https://api.github.com/repos/${repo}`, {
      headers: { Authorization: `Bearer ${creds.token}`, Accept: "application/vnd.github+json" },
    });
    await expectOk(res, "GitHub");
    const data = (await res.json()) as { permissions?: { push?: boolean }; default_branch?: string };
    if (!data.permissions?.push) throw new Error("Token can read the repo but cannot push. Grant Contents: read & write.");
    return `Connected to ${repo} (default branch ${data.default_branch}). Push access confirmed.`;
  },
  async wordpress({ creds, website }) {
    const base = website?.publishConfig.baseUrl || (website ? `https://${website.domain}` : "");
    const res = await fetch(`${base.replace(/\/$/, "")}/wp-json/wp/v2/users/me?context=edit`, {
      headers: { Authorization: `Basic ${Buffer.from(`${creds.username}:${creds.appPassword}`).toString("base64")}` },
    });
    await expectOk(res, "WordPress");
    const data = (await res.json()) as { name?: string; capabilities?: Record<string, boolean> };
    if (!data.capabilities?.publish_posts) throw new Error(`Authenticated as ${data.name}, but this user cannot publish posts.`);
    return `Connected as ${data.name}; can publish posts.`;
  },
  async custom_api({ creds, website }) {
    const url = website?.publishConfig.endpoint;
    if (!url) throw new Error("Set the endpoint URL in this website's publishing settings first.");
    const res = await fetch(url, { method: "HEAD", headers: { Authorization: `Bearer ${creds.token}` } });
    if (res.status >= 500) throw new Error(`Endpoint returned HTTP ${res.status}`);
    return `Endpoint reachable (HTTP ${res.status}).`;
  },
};

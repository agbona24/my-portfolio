import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/crm/db";

export const dynamic = "force-dynamic";

// Public lead intake. Websites POST enquiries here (alongside their existing form handler)
// so leads can be attributed to source, landing page and article. Only stores what was submitted.

const Lead = z.object({
  domain: z.string().max(255),
  name: z.string().max(200).optional(),
  email: z.string().email().max(320).optional(),
  type: z.enum(["contact", "demo", "service", "partnership"]).default("contact"),
  message: z.string().max(5000).optional(),
  landingPage: z.string().max(1024).optional(),
  referrer: z.string().max(1024).optional(),
  utm: z.record(z.string(), z.string().max(200)).optional(),
});

const AI = /chatgpt|openai|perplexity|gemini|bard|copilot|claude|anthropic|you\.com|phind/i;
const SEARCH = /google\.|bing\.|duckduckgo|yahoo\.|ecosia|baidu|yandex/i;
const SOCIAL = /linkedin|facebook|fb\.|instagram|t\.co|twitter|x\.com|youtube|tiktok|whatsapp/i;

function classify(referrer?: string, utm?: Record<string, string>) {
  const medium = utm?.utm_medium?.toLowerCase() ?? "";
  if (/cpc|ppc|paid/.test(medium)) return "paid";
  if (medium === "email" || utm?.utm_source?.toLowerCase().includes("newsletter")) return "email";
  if (medium === "social") return "social";
  if (!referrer) return "direct";
  if (AI.test(referrer)) return "ai";
  if (SEARCH.test(referrer)) return "organic";
  if (SOCIAL.test(referrer)) return "social";
  return "referral";
}

function cors(req: Request, domains: string[]) {
  const origin = req.headers.get("origin") ?? "";
  let host = "";
  try {
    host = new URL(origin).hostname.replace(/^www\./, "");
  } catch {}
  const allowed = domains.includes(host) || host === "localhost";
  return {
    allowed,
    headers: {
      ...(allowed ? { "Access-Control-Allow-Origin": origin } : {}),
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      Vary: "Origin",
    },
  };
}

const domains = async () => (await db.website.findMany({ select: { domain: true } })).map((w) => w.domain.replace(/^www\./, ""));

export async function OPTIONS(req: Request) {
  const { headers } = cors(req, await domains());
  return new NextResponse(null, { status: 204, headers });
}

export async function POST(req: Request) {
  const { allowed, headers } = cors(req, await domains());
  if (!allowed) return NextResponse.json({ error: "Origin not allowed" }, { status: 403, headers });
  const parsed = Lead.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid lead" }, { status: 400, headers });
  const l = parsed.data;

  const website = await db.website.findFirst({ where: { domain: l.domain.replace(/^www\./, "") } });
  let articleId: string | undefined;
  if (website && l.landingPage) {
    const path = (() => {
      try {
        return new URL(l.landingPage!).pathname.replace(/\/$/, "");
      } catch {
        return "";
      }
    })();
    if (path) {
      const a = await db.article.findFirst({ where: { websiteId: website.id, publishedUrl: { endsWith: path } }, select: { id: true } });
      articleId = a?.id;
    }
  }
  await db.lead.create({
    data: {
      websiteId: website?.id,
      articleId,
      name: l.name,
      email: l.email,
      type: l.type,
      message: l.message,
      landingPage: l.landingPage,
      referrer: l.referrer,
      utm: l.utm,
      source: classify(l.referrer, l.utm),
    },
  });
  return NextResponse.json({ ok: true }, { headers });
}

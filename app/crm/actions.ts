"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/crm/db";
import { createSession, destroySession, hashPassword, requireUser, verifyLogin } from "@/lib/crm/auth";
import { audit } from "@/lib/crm/audit-log";
import { encryptJson, decryptJson } from "@/lib/crm/crypto";
import { enqueue } from "@/lib/crm/queue";
import { MANUAL_PRIORITY, JOB_TYPES } from "@/lib/crm/dispatcher";
import { updateSettings, type ScheduleSlot } from "@/lib/crm/settings";
import { provider } from "@/lib/crm/integrations/registry";
import { TESTS } from "@/lib/crm/integrations/test";
import { markdownToSections, slugify, wordCount } from "@/lib/crm/content";
import { seoAudit } from "@/lib/crm/seo";

export type ActionResult = { ok: boolean; message: string } | null;
const ok = (message: string): ActionResult => ({ ok: true, message });
const fail = (message: string): ActionResult => ({ ok: false, message });
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const lines = (f: FormData, k: string) => str(f, k).split(/[\n,]/).map((s) => s.trim()).filter(Boolean);
const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

// ---------------- auth ----------------

const attempts = new Map<string, { n: number; until: number }>();

export async function login(_: ActionResult, f: FormData): Promise<ActionResult> {
  const email = str(f, "email").toLowerCase();
  const a = attempts.get(email);
  if (a && a.until > Date.now()) return fail("Too many attempts. Try again in a few minutes.");
  const user = await verifyLogin(email, str(f, "password"));
  if (!user) {
    const n = (a?.n ?? 0) + 1;
    attempts.set(email, { n, until: n >= 5 ? Date.now() + 10 * 60_000 : 0 });
    return fail("Invalid email or password.");
  }
  attempts.delete(email);
  await createSession(user);
  await audit(user.id, "login", "user", user.id);
  redirect("/crm");
}

export async function logout() {
  await destroySession();
  redirect("/crm/login");
}

// ---------------- agent control ----------------

export async function setAgentState(state: "running" | "paused" | "stopped") {
  const u = await requireUser("EDITOR");
  await updateSettings({ agentState: state });
  if (state === "stopped") {
    // Stop = pause + cancel everything still waiting (manual jobs included).
    await db.job.updateMany({ where: { status: "QUEUED" }, data: { status: "CANCELLED", finishedAt: new Date(), lastError: "Cancelled: agent stopped" } });
  }
  await db.agentLog.create({ data: { agent: "strategist", message: `Agent ${state} by ${u.name}`, level: state === "running" ? "info" : "warn" } });
  await audit(u.id, `agent.${state}`, "agent");
  revalidatePath("/crm", "layout");
}

const RUNNABLE = new Set(["topics.discover", "audit.run", "analytics.sync", "content.refresh"]);

export async function runTaskNow(_: ActionResult, f: FormData): Promise<ActionResult> {
  const u = await requireUser("EDITOR");
  const type = str(f, "type");
  const websiteId = str(f, "websiteId");
  if (!RUNNABLE.has(type) || !JOB_TYPES.includes(type)) return fail("Unknown task");
  if (!websiteId) return fail("Choose a website");
  await enqueue(type, { websiteId, manual: true }, { websiteId, priority: MANUAL_PRIORITY });
  await audit(u.id, "task.run_now", "job", undefined, { type, websiteId });
  revalidatePath("/crm/agents");
  return ok("Queued. It runs on the next worker or cron tick.");
}

export async function startArticleNow(_: ActionResult, f: FormData): Promise<ActionResult> {
  const u = await requireUser("EDITOR");
  const websiteId = str(f, "websiteId");
  const topicId = str(f, "topicId");
  const topic = topicId ? await db.topic.findUnique({ where: { id: topicId } }) : null;
  const slotKey = `manual:${websiteId || topic?.websiteId}:${Date.now()}`;
  if (topic) await db.topic.update({ where: { id: topic.id }, data: { status: "APPROVED" } });
  await enqueue("pipeline.slot", { websiteId: websiteId || topic?.websiteId, slotKey, manual: true }, { websiteId: websiteId || topic?.websiteId, priority: MANUAL_PRIORITY, idempotencyKey: slotKey });
  await audit(u.id, "article.generate_now", "website", websiteId || topic?.websiteId);
  revalidatePath("/crm/content");
  return ok("Article generation queued.");
}

export async function writeTopicNow(topicId: string): Promise<ActionResult> {
  const f = new FormData();
  f.set("topicId", topicId);
  return startArticleNow(null, f);
}

export async function retryJob(id: string) {
  await requireUser("EDITOR");
  await db.job.update({ where: { id }, data: { status: "QUEUED", runAt: new Date(), attempts: 0, lastError: null, priority: MANUAL_PRIORITY } });
  revalidatePath("/crm/agents");
}

export async function cancelJob(id: string) {
  await requireUser("EDITOR");
  await db.job.updateMany({ where: { id, status: "QUEUED" }, data: { status: "CANCELLED", finishedAt: new Date() } });
  revalidatePath("/crm/agents");
}

const SettingsSchema = z.object({
  timezone: z.string().min(2),
  dailyTokenBudget: z.coerce.number().int().min(10_000),
  maxWebSearchesPerArticle: z.coerce.number().int().min(1).max(20),
  topicBacklogTarget: z.coerce.number().int().min(0).max(100),
  auditIntervalDays: z.coerce.number().int().min(1).max(60),
});

export async function saveEngineSettings(_: ActionResult, f: FormData): Promise<ActionResult> {
  const u = await requireUser("OWNER");
  const parsed = SettingsSchema.safeParse(Object.fromEntries(f));
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  try {
    new Intl.DateTimeFormat("en", { timeZone: parsed.data.timezone });
  } catch {
    return fail("Unknown timezone");
  }
  const times = f.getAll("slotTime").map(String);
  const themes = f.getAll("slotTheme").map(String);
  const schedule: ScheduleSlot[] = times
    .map((t, i) => ({ time: t.trim(), theme: (themes[i] ?? "").trim() }))
    .filter((s) => /^\d{2}:\d{2}$/.test(s.time) && s.theme)
    .sort((a, b) => a.time.localeCompare(b.time));
  await updateSettings({ ...parsed.data, schedule });
  await audit(u.id, "settings.update", "settings", undefined, { ...parsed.data, slots: schedule.length });
  revalidatePath("/crm", "layout");
  return ok("Settings saved.");
}

// ---------------- websites ----------------

const WebsiteSchema = z.object({
  name: z.string().min(1),
  domain: z.string().min(3).transform((d) => d.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "").toLowerCase()),
  category: z.string().min(1),
  audience: z.string(),
  brandVoice: z.string(),
  authorName: z.string().min(1),
  authorBio: z.string(),
  ctaLabel: z.string().optional(),
  ctaUrl: z.string().optional(),
  autonomyMode: z.enum(["MANUAL", "SEMI_AUTONOMOUS", "FULL_AUTONOMOUS"]),
  articlesPerDay: z.coerce.number().int().min(0).max(6),
  publishTarget: z.enum(["NONE", "GITHUB_NEXTJS", "WORDPRESS", "CUSTOM_API"]),
  status: z.enum(["DRAFT", "ACTIVE", "PAUSED"]),
  gscProperty: z.string().optional(),
  ga4PropertyId: z.string().optional(),
});

export async function saveWebsite(_: ActionResult, f: FormData): Promise<ActionResult> {
  const u = await requireUser("OWNER");
  const parsed = WebsiteSchema.safeParse(Object.fromEntries(f));
  if (!parsed.success) return fail(`${parsed.error.issues[0].path.join(".")}: ${parsed.error.issues[0].message}`);
  const d = parsed.data;
  const id = str(f, "id");
  const publishConfig: Record<string, string> = {};
  for (const k of ["repo", "branch", "postsDir", "manifestPath", "sitemapPath", "blogBaseUrl", "baseUrl", "categoryId", "endpoint"]) {
    const v = str(f, `pc_${k}`);
    if (v) publishConfig[k] = v;
  }
  const data = {
    ...d,
    ctaLabel: d.ctaLabel || null,
    ctaUrl: d.ctaUrl || null,
    gscProperty: d.gscProperty || null,
    ga4PropertyId: d.ga4PropertyId || null,
    targetCountries: lines(f, "targetCountries"),
    primaryKeywords: lines(f, "primaryKeywords"),
    secondaryKeywords: lines(f, "secondaryKeywords"),
    contentCategories: lines(f, "contentCategories"),
    autoPublishCategories: lines(f, "autoPublishCategories"),
    publishConfig,
  };
  try {
    const w = id ? await db.website.update({ where: { id }, data }) : await db.website.create({ data });
    await audit(u.id, id ? "website.update" : "website.create", "website", w.id, { domain: w.domain });
    revalidatePath("/crm/websites");
    if (!id) redirect(`/crm/websites/${w.id}`);
    return ok("Website saved.");
  } catch (e) {
    if (errMsg(e).includes("NEXT_REDIRECT")) throw e;
    return fail(errMsg(e).includes("Unique") ? "A website with this domain already exists." : errMsg(e));
  }
}

/** Confirms the domain serves a live site over HTTPS before enabling auto-publishing. */
export async function verifyDomain(id: string): Promise<ActionResult> {
  const u = await requireUser("OWNER");
  const w = await db.website.findUniqueOrThrow({ where: { id } });
  try {
    const res = await fetch(`https://${w.domain}`, { redirect: "follow", signal: AbortSignal.timeout(15000) });
    const final = new URL(res.url).hostname.replace(/^www\./, "");
    if (!res.ok) return fail(`https://${w.domain} returned HTTP ${res.status}`);
    if (final !== w.domain) return fail(`https://${w.domain} redirects to ${final}. Update the domain or the redirect first.`);
    await db.website.update({ where: { id }, data: { domainVerified: true } });
    await audit(u.id, "website.verify", "website", id);
    revalidatePath(`/crm/websites/${id}`);
    return ok(`Verified: https://${w.domain} is live (HTTP ${res.status}).`);
  } catch (e) {
    return fail(`Could not reach https://${w.domain}: ${errMsg(e)}`);
  }
}

export async function deleteWebsite(id: string) {
  const u = await requireUser("OWNER");
  const w = await db.website.delete({ where: { id } });
  await audit(u.id, "website.delete", "website", id, { domain: w.domain });
  redirect("/crm/websites");
}

// ---------------- knowledge base ----------------

const KbSchema = z.object({
  section: z.string().min(1),
  title: z.string().min(1).max(190),
  body: z.string().min(1),
  kind: z.enum(["FACT", "OPINION", "APPROVED_CLAIM", "RESTRICTED", "WRITING_STYLE", "REFERENCE"]),
});

export async function saveKnowledge(_: ActionResult, f: FormData): Promise<ActionResult> {
  const u = await requireUser("EDITOR");
  const file = f.get("file");
  let body = str(f, "body");
  let sourceFile: string | undefined;
  if (file instanceof File && file.size > 0) {
    if (file.size > 2_000_000) return fail("Files up to 2 MB (plain text or markdown).");
    if (!/\.(txt|md|markdown|csv|json)$/i.test(file.name)) return fail("Upload .txt, .md, .csv or .json. For PDFs/Docs, paste the text.");
    body = [body, await file.text()].filter(Boolean).join("\n\n");
    sourceFile = file.name;
  }
  const parsed = KbSchema.safeParse({ ...Object.fromEntries(f), body });
  if (!parsed.success) return fail(`${parsed.error.issues[0].path.join(".")}: ${parsed.error.issues[0].message}`);
  const id = str(f, "id");
  const data = { ...parsed.data, verified: f.get("verified") === "on", tags: lines(f, "tags"), ...(sourceFile ? { sourceFile } : {}) };
  const e = id ? await db.knowledgeEntry.update({ where: { id }, data }) : await db.knowledgeEntry.create({ data });
  await audit(u.id, id ? "kb.update" : "kb.create", "knowledge", e.id, { title: e.title });
  revalidatePath("/crm/knowledge");
  return ok("Saved.");
}

export async function deleteKnowledge(id: string) {
  const u = await requireUser("EDITOR");
  await db.knowledgeEntry.delete({ where: { id } });
  await audit(u.id, "kb.delete", "knowledge", id);
  revalidatePath("/crm/knowledge");
}

// ---------------- integrations ----------------

export async function saveIntegration(_: ActionResult, f: FormData): Promise<ActionResult> {
  const u = await requireUser("OWNER");
  const p = provider(str(f, "provider"));
  if (!p) return fail("Unknown provider");
  const websiteId = p.scope === "website" ? str(f, "websiteId") || null : null;
  if (p.scope === "website" && !websiteId) return fail("Choose a website");
  const existing = await db.integration.findFirst({ where: { provider: p.id, websiteId } });
  const prev = existing ? (decryptJson<Record<string, string>>(existing.credentials) ?? {}) : {};
  const creds: Record<string, string> = { ...prev };
  for (const fd of p.fields) {
    const v = str(f, fd.key);
    if (v) creds[fd.key] = v; // blank secret = keep the stored value
  }
  const missing = p.fields.filter((fd) => !creds[fd.key]).map((fd) => fd.label);
  if (missing.length) return fail(`Missing: ${missing.join(", ")}`);
  const data = { credentials: encryptJson(creds), status: "NOT_CONFIGURED" as const, lastError: null };
  const row = existing
    ? await db.integration.update({ where: { id: existing.id }, data })
    : await db.integration.create({ data: { ...data, provider: p.id, websiteId, config: {} } });
  await audit(u.id, "integration.save", "integration", row.id, { provider: p.id, websiteId });
  const tested = await testIntegration(row.id);
  revalidatePath("/crm/integrations");
  return tested;
}

export async function testIntegration(id: string): Promise<ActionResult> {
  await requireUser("EDITOR");
  const row = await db.integration.findUniqueOrThrow({ where: { id }, include: { website: true } });
  const test = TESTS[row.provider];
  if (!test) {
    await db.integration.update({ where: { id }, data: { status: "NOT_CONFIGURED", lastTestedAt: new Date(), lastError: "No adapter yet for this provider (planned)." } });
    return fail("Credentials saved. This provider's adapter arrives in a later phase, so it can't be tested yet.");
  }
  try {
    const msg = await test({
      creds: decryptJson<Record<string, string>>(row.credentials) ?? {},
      config: (row.config as Record<string, unknown>) ?? {},
      website: row.website ? { domain: row.website.domain, publishConfig: (row.website.publishConfig as Record<string, string>) ?? {} } : undefined,
    });
    await db.integration.update({ where: { id }, data: { status: "CONNECTED", lastTestedAt: new Date(), lastSuccessAt: new Date(), lastError: null } });
    revalidatePath("/crm/integrations");
    return ok(msg);
  } catch (e) {
    await db.integration.update({ where: { id }, data: { status: "ERROR", lastTestedAt: new Date(), lastError: errMsg(e).slice(0, 2000) } });
    revalidatePath("/crm/integrations");
    return fail(errMsg(e));
  }
}

export async function removeIntegration(id: string) {
  const u = await requireUser("OWNER");
  await db.integration.delete({ where: { id } });
  await audit(u.id, "integration.remove", "integration", id);
  revalidatePath("/crm/integrations");
}

// ---------------- topics ----------------

export async function setTopicStatus(id: string, status: "APPROVED" | "REJECTED" | "SUGGESTED") {
  const u = await requireUser("EDITOR");
  await db.topic.update({ where: { id }, data: { status } });
  await audit(u.id, `topic.${status.toLowerCase()}`, "topic", id);
  revalidatePath("/crm/topics");
}

// ---------------- articles ----------------

export async function saveArticle(_: ActionResult, f: FormData): Promise<ActionResult> {
  const u = await requireUser("EDITOR");
  const id = str(f, "id");
  const a = await db.article.findUniqueOrThrow({ where: { id } });
  const content = str(f, "content");
  const title = str(f, "title");
  const slug = slugify(str(f, "slug") || title);
  if (a.status === "PUBLISHED" && slug !== a.slug) return fail("The slug of a published article can't change (it would break its URL).");
  let faqs: { question: string; answer: string }[] = [];
  try {
    faqs = JSON.parse(str(f, "faqs") || "[]");
  } catch {
    return fail("FAQs must be valid JSON: [{\"question\": …, \"answer\": …}]");
  }
  const next = {
    title,
    slug,
    seoTitle: str(f, "seoTitle"),
    metaDescription: str(f, "metaDescription"),
    excerpt: str(f, "excerpt"),
    targetKeyword: str(f, "targetKeyword"),
    category: str(f, "category"),
    content,
    faqs,
  };
  const scored = seoAudit({ ...a, ...next });
  await db.$transaction([
    db.article.update({
      where: { id },
      data: { ...next, wordCount: wordCount(content), seoScore: scored.score, gateReport: { ...((a.gateReport as object) ?? {}), seo: scored.findings } as object },
    }),
    db.articleRevision.create({ data: { articleId: id, title, content, note: "Edited", createdBy: u.id } }),
  ]);
  await audit(u.id, "article.edit", "article", id);
  revalidatePath(`/crm/content/${id}`);
  return ok(`Saved. SEO score ${scored.score}. ${markdownToSections(content).length} sections.`);
}

export async function articleAction(id: string, action: "approve" | "reject" | "publish" | "optimize" | "regate" | "regenerate" | "delete", scheduleFor?: string): Promise<ActionResult> {
  const u = await requireUser("EDITOR");
  const a = await db.article.findUniqueOrThrow({ where: { id }, include: { website: true } });
  const pub = async (runAt?: Date) =>
    enqueue("article.publish", { articleId: id }, { websiteId: a.websiteId, priority: MANUAL_PRIORITY, runAt, idempotencyKey: `publish:${id}:${Date.now()}` });
  switch (action) {
    case "approve":
      if (scheduleFor) {
        const when = new Date(scheduleFor);
        if (isNaN(when.getTime()) || when < new Date()) return fail("Pick a future date and time.");
        await db.article.update({ where: { id }, data: { status: "SCHEDULED", scheduledFor: when } });
      } else {
        await db.article.update({ where: { id }, data: { status: "APPROVED" } });
      }
      break;
    case "publish":
      if (a.status === "PUBLISHED") return fail("Already published.");
      if (a.website.publishTarget === "NONE") return fail("This website has no publishing target configured.");
      await db.article.update({ where: { id }, data: { status: "APPROVED" } });
      await pub();
      break;
    case "reject":
      await db.article.update({ where: { id }, data: { status: "REJECTED" } });
      break;
    case "optimize":
      await enqueue("article.optimize", { articleId: id, requeueGate: false }, { websiteId: a.websiteId, priority: MANUAL_PRIORITY });
      break;
    case "regate":
      await enqueue("article.gate", { articleId: id }, { websiteId: a.websiteId, priority: MANUAL_PRIORITY });
      break;
    case "regenerate":
      if (a.status === "PUBLISHED") return fail("Published articles aren't regenerated (URL and history are preserved). Edit it instead.");
      await db.article.update({ where: { id }, data: { status: "RESEARCHING" } });
      await enqueue("article.write", { articleId: id }, { websiteId: a.websiteId, priority: MANUAL_PRIORITY, idempotencyKey: `write:${id}:${Date.now()}` });
      break;
    case "delete":
      if (a.status === "PUBLISHED") return fail("Unpublish it on the website first; deleting here would orphan the live page's history.");
      await db.article.delete({ where: { id } });
      await audit(u.id, "article.delete", "article", id, { title: a.title });
      redirect("/crm/content");
  }
  await audit(u.id, `article.${action}`, "article", id);
  revalidatePath("/crm/content");
  revalidatePath(`/crm/content/${id}`);
  return ok(
    {
      approve: scheduleFor ? "Scheduled." : "Approved.",
      publish: "Publishing queued.",
      reject: "Rejected.",
      optimize: "Optimisation queued.",
      regate: "Quality review queued.",
      regenerate: "Regeneration queued.",
      delete: "Deleted.",
    }[action],
  );
}

// ---------------- audit issues ----------------

export async function setIssueStatus(id: string, status: "FIXED" | "IGNORED" | "OPEN") {
  const u = await requireUser("EDITOR");
  await db.auditIssue.update({ where: { id }, data: { status } });
  await audit(u.id, `issue.${status.toLowerCase()}`, "audit_issue", id);
  revalidatePath("/crm/audit");
}

// ---------------- users ----------------

export async function saveUser(_: ActionResult, f: FormData): Promise<ActionResult> {
  const u = await requireUser("OWNER");
  const email = str(f, "email").toLowerCase();
  const role = str(f, "role") as "OWNER" | "EDITOR" | "VIEWER";
  const password = str(f, "password");
  if (!email.includes("@") || !["OWNER", "EDITOR", "VIEWER"].includes(role)) return fail("Email and role are required.");
  if (password && password.length < 12) return fail("Passwords must be at least 12 characters.");
  const existing = await db.user.findUnique({ where: { email } });
  if (!existing && !password) return fail("Set a password for the new user.");
  if (existing?.id === u.id && role !== "OWNER") return fail("You can't remove your own owner role.");
  await db.user.upsert({
    where: { email },
    create: { email, name: str(f, "name") || email, role, passwordHash: await hashPassword(password) },
    update: { name: str(f, "name") || existing?.name, role, ...(password ? { passwordHash: await hashPassword(password) } : {}) },
  });
  await audit(u.id, existing ? "user.update" : "user.create", "user", undefined, { email, role });
  revalidatePath("/crm/settings");
  return ok("User saved.");
}

export async function deleteUser(id: string) {
  const u = await requireUser("OWNER");
  if (id === u.id) return;
  await db.user.delete({ where: { id } });
  await audit(u.id, "user.delete", "user", id);
  revalidatePath("/crm/settings");
}

import type { Job } from "@prisma/client";
import { claimNext, completeJob, failJob } from "./queue";
import { getSettings } from "./settings";
import { runAgent, type RunContext } from "./agents/run";
import { discoverTopics } from "./agents/topics";
import { runGate, runOptimize, runPublish, runResearch, runSlot, runWrite } from "./agents/article";
import { runAudit } from "./agents/audit";
import { runAnalyticsSync, runContentRefresh } from "./agents/analytics";
import { BudgetExceededError, LlmNotConfiguredError } from "./llm";

/** Manual "Run now" jobs use this priority and run even while the agent is paused. */
export const MANUAL_PRIORITY = 100;

type P = Record<string, unknown>;
const HANDLERS: Record<string, { agent: string; run: (job: Job, p: P) => Promise<unknown> }> = {
  "topics.discover": {
    agent: "trend",
    run: (job, p) => runAgent("trend", { jobId: job.id, websiteId: p.websiteId as string, input: p as object }, (ctx) => discoverTopics(ctx, p.websiteId as string, p.theme as string | undefined)),
  },
  "pipeline.slot": {
    agent: "content_strategist",
    run: (job, p) => runAgent("content_strategist", { jobId: job.id, websiteId: p.websiteId as string, input: p as object }, (ctx) => runSlot(ctx, p as never)),
  },
  "article.research": { agent: "research", run: (job, p) => articleRun("research", job, p, runResearch) },
  "article.write": { agent: "writer", run: (job, p) => articleRun("writer", job, p, runWrite) },
  "article.optimize": { agent: "seo", run: (job, p) => articleRun("seo", job, p, runOptimize) },
  "article.gate": { agent: "research", run: (job, p) => articleRun("research", job, p, runGate) },
  "article.publish": { agent: "strategist", run: (job, p) => articleRun("strategist", job, p, (ctx, pp) => runPublish(ctx, pp, job)) },
  "audit.run": {
    agent: "technical_seo",
    run: (job, p) => runAgent("technical_seo", { jobId: job.id, websiteId: p.websiteId as string }, (ctx) => runAudit(ctx, p as never)),
  },
  "analytics.sync": {
    agent: "analytics",
    run: (job, p) => runAgent("analytics", { jobId: job.id, websiteId: p.websiteId as string }, (ctx) => runAnalyticsSync(ctx, p as never)),
  },
  "content.refresh": {
    agent: "refresh",
    run: (job, p) => runAgent("refresh", { jobId: job.id, websiteId: p.websiteId as string }, (ctx) => runContentRefresh(ctx, p as never)),
  },
};

type ArticleHandler = (ctx: RunContext, p: { articleId: string }) => Promise<{ summary: string; output?: object }>;

async function articleRun(agent: string, job: Job, p: P, fn: ArticleHandler) {
  const { db } = await import("./db");
  const a = await db.article.findUnique({ where: { id: p.articleId as string }, select: { websiteId: true } });
  if (!a) throw new Error("Article no longer exists");
  return runAgent(agent, { jobId: job.id, websiteId: a.websiteId, input: p as object }, (ctx) => fn(ctx, p as { articleId: string }));
}

export const JOB_TYPES = Object.keys(HANDLERS);

export async function runJob(job: Job) {
  const h = HANDLERS[job.type];
  if (!h) return failJob(job.id, `Unknown job type ${job.type}`, { retryable: false });
  try {
    const result = await h.run(job, job.payload as P);
    await completeJob(job.id, (result ?? undefined) as object | undefined);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    // Configuration problems won't fix themselves on retry.
    const retryable = !(e instanceof LlmNotConfiguredError);
    if (e instanceof BudgetExceededError) {
      // Push to tomorrow instead of burning attempts.
      const { db } = await import("./db");
      const tomorrow = new Date();
      tomorrow.setUTCHours(24, 5, 0, 0);
      await db.job.update({ where: { id: job.id }, data: { status: "QUEUED", runAt: tomorrow, lastError: msg, attempts: { decrement: 1 }, lockedAt: null, lockedBy: null } });
      return;
    }
    await failJob(job.id, msg, { retryable });
  }
}

/** Process jobs until the time budget is used. Returns how many ran. */
export async function processJobs(workerId: string, budgetMs: number) {
  const started = Date.now();
  let ran = 0;
  while (Date.now() - started < budgetMs) {
    const { agentState } = await getSettings();
    const job = await claimNext(workerId, agentState === "running" ? -1000 : MANUAL_PRIORITY);
    if (!job) break;
    await runJob(job);
    ran++;
  }
  return ran;
}

import type { Prisma, RunStatus } from "@prisma/client";
import { db } from "../db";
import type { UsageSink } from "../llm";

export interface RunContext extends UsageSink {
  runId: string;
  agent: string;
  websiteId?: string;
  log(message: string, level?: "info" | "warn" | "error"): Promise<void>;
}

export class SkipRun extends Error {}

/** Wraps one agent execution: AgentRun row, token accounting, logs, error capture. */
export async function runAgent<T extends Prisma.InputJsonValue | void>(
  agent: string,
  opts: { jobId?: string; websiteId?: string; input?: Prisma.InputJsonValue },
  fn: (ctx: RunContext) => Promise<{ summary: string; output?: T }>,
): Promise<T | undefined> {
  const run = await db.agentRun.create({
    data: { agent, jobId: opts.jobId, websiteId: opts.websiteId, input: opts.input },
  });
  let inputTokens = 0;
  let outputTokens = 0;
  const ctx: RunContext = {
    runId: run.id,
    agent,
    websiteId: opts.websiteId,
    addUsage(i, o) {
      inputTokens += i;
      outputTokens += o;
    },
    async log(message, level = "info") {
      await db.agentLog.create({ data: { runId: run.id, agent, level, message, websiteId: opts.websiteId } });
    },
  };
  const finish = (status: RunStatus, data: Partial<Prisma.AgentRunUpdateInput>) =>
    db.agentRun.update({ where: { id: run.id }, data: { status, finishedAt: new Date(), inputTokens, outputTokens, ...data } });

  try {
    const res = await fn(ctx);
    await finish("SUCCEEDED", { summary: res.summary, output: (res.output ?? undefined) as Prisma.InputJsonValue | undefined });
    await ctx.log(res.summary);
    return res.output;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (e instanceof SkipRun) {
      await finish("SKIPPED", { summary: msg });
      await ctx.log(msg, "warn");
      return undefined;
    }
    await finish("FAILED", { error: msg, summary: `Failed: ${msg.slice(0, 200)}` });
    await ctx.log(`Failed: ${msg}`, "error");
    throw e;
  }
}

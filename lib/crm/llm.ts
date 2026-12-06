import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import type { z } from "zod";
import { db } from "./db";
import { decryptJson } from "./crypto";
import { getSettings } from "./settings";

export const MODEL = process.env.CRM_MODEL || "gpt-5.5";

export class BudgetExceededError extends Error {}
export class LlmNotConfiguredError extends Error {}

export interface UsageSink {
  addUsage(input: number, output: number): void;
}

let cached: { key: string; client: OpenAI } | null = null;

/** API key from the Integrations page (encrypted), falling back to OPENAI_API_KEY. */
export async function getClient(): Promise<OpenAI> {
  let creds: { apiKey?: string } | null = null;
  try {
    const row = await db.integration.findFirst({ where: { provider: "openai", websiteId: null } });
    creds = row ? decryptJson<{ apiKey?: string }>(row.credentials) : null;
  } catch {
    // DB unavailable: fall back to the environment key below.
  }
  const key = creds?.apiKey || process.env.OPENAI_API_KEY;
  if (!key) throw new LlmNotConfiguredError("OpenAI is not connected. Add an API key under Integrations.");
  if (cached?.key !== key) cached = { key, client: new OpenAI({ apiKey: key, timeout: 270_000, maxRetries: 1 }) };
  return cached.client;
}

/** Tokens used today across all agent runs (UTC day). */
export async function tokensUsedToday() {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const agg = await db.agentRun.aggregate({
    where: { startedAt: { gte: start } },
    _sum: { inputTokens: true, outputTokens: true },
  });
  return (agg._sum.inputTokens ?? 0) + (agg._sum.outputTokens ?? 0);
}

async function assertBudget() {
  const { dailyTokenBudget } = await getSettings();
  const used = await tokensUsedToday();
  if (used >= dailyTokenBudget) {
    throw new BudgetExceededError(`Daily token budget reached (${used.toLocaleString()} / ${dailyTokenBudget.toLocaleString()}).`);
  }
}

type Effort = "low" | "medium" | "high" | "xhigh";

function checkStatus(res: OpenAI.Responses.Response) {
  for (const item of res.output) {
    if (item.type === "message") {
      for (const c of item.content) if (c.type === "refusal") throw new Error(`The model declined this request: ${c.refusal.slice(0, 200)}`);
    }
  }
  if (res.status === "incomplete") {
    const why = res.incomplete_details?.reason;
    throw new Error(why === "max_output_tokens" ? "The model hit max_output_tokens before finishing." : `The model stopped early (${why ?? "incomplete"}).`);
  }
  if (res.status === "failed") throw new Error(`OpenAI request failed: ${res.error?.message ?? "unknown error"}`);
}

/** One structured call: returns data validated against the Zod schema. */
export async function structured<S extends z.ZodType>(
  sink: UsageSink,
  schema: S,
  args: { system: string; prompt: string; maxTokens?: number; effort?: Effort },
): Promise<z.infer<S>> {
  await assertBudget();
  const client = await getClient();
  const res = await client.responses.parse({
    model: MODEL,
    instructions: args.system,
    input: args.prompt,
    max_output_tokens: args.maxTokens ?? 16000,
    reasoning: { effort: args.effort ?? "medium" },
    text: { format: zodTextFormat(schema, "result") },
  });
  sink.addUsage(res.usage?.input_tokens ?? 0, res.usage?.output_tokens ?? 0);
  checkStatus(res);
  if (res.output_parsed == null) throw new Error("Model output did not match the expected schema.");
  return res.output_parsed as z.infer<S>;
}

export interface WebSource {
  url: string;
  title: string;
  citedText?: string;
}

/**
 * Research with OpenAI's built-in web search. Returns the model's notes plus every
 * source it actually retrieved or cited, so later steps can only cite real URLs.
 * `citedText` is the passage of the notes the citation supports (OpenAI does not
 * return the source's own text), so treat it as "cited for", not as a quote.
 */
export async function webResearch(
  sink: UsageSink,
  args: { system: string; prompt: string; maxSearches: number },
): Promise<{ notes: string; sources: WebSource[] }> {
  await assertBudget();
  const client = await getClient();
  const res = await client.responses.create({
    model: MODEL,
    instructions: `${args.system}\nUse at most ${args.maxSearches} web searches. Cite sources inline.`,
    input: args.prompt,
    max_output_tokens: 32000,
    reasoning: { effort: "medium" },
    tools: [{ type: "web_search", search_context_size: "medium" }],
    include: ["web_search_call.action.sources"],
  });
  sink.addUsage(res.usage?.input_tokens ?? 0, res.usage?.output_tokens ?? 0);
  checkStatus(res);

  const sources = new Map<string, WebSource>();
  let notes = "";
  for (const item of res.output) {
    if (item.type === "web_search_call") {
      const action = item.action as { sources?: { url: string }[] } | undefined;
      for (const src of action?.sources ?? []) if (!sources.has(src.url)) sources.set(src.url, { url: src.url, title: src.url });
    } else if (item.type === "message") {
      for (const c of item.content) {
        if (c.type !== "output_text") continue;
        notes += c.text;
        for (const a of c.annotations ?? []) {
          if (a.type !== "url_citation") continue;
          const span = c.text.slice(a.start_index, a.end_index);
          const prev = sources.get(a.url);
          sources.set(a.url, {
            url: a.url,
            title: a.title || prev?.title || a.url,
            citedText: [prev?.citedText, span].filter(Boolean).join(" … ").slice(0, 1500) || undefined,
          });
        }
      }
    }
  }
  // Prefer sources the answer actually cites; pages that were only consulted add noise.
  const all = [...sources.values()];
  const cited = all.filter((s) => s.citedText);
  return { notes: notes.trim(), sources: cited.length ? cited : all };
}

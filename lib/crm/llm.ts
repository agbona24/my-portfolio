import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { db } from "./db";
import { decryptJson } from "./crypto";
import { getSettings } from "./settings";

export const MODEL = process.env.CRM_MODEL || "claude-opus-5-5";
// Opt into server-side refusal fallback (routes a declined request to a fallback model).
const FALLBACK_BETA = "server-side-fallback-2026-07-01" as const;

export class BudgetExceededError extends Error {}
export class LlmNotConfiguredError extends Error {}

export interface UsageSink {
  addUsage(input: number, output: number): void;
}

let cached: { key: string; client: Anthropic } | null = null;

/** API key from the Integrations page (encrypted), falling back to ANTHROPIC_API_KEY. */
export async function getClient(): Promise<Anthropic> {
  const row = await db.integration.findFirst({ where: { provider: "anthropic", websiteId: null } });
  const creds = row ? decryptJson<{ apiKey?: string }>(row.credentials) : null;
  const key = creds?.apiKey || process.env.ANTHROPIC_API_KEY;
  if (!key) throw new LlmNotConfiguredError("Anthropic is not connected. Add an API key under Integrations.");
  if (cached?.key !== key) cached = { key, client: new Anthropic({ apiKey: key }) };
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

function checkStop(res: { stop_reason: string | null; stop_details?: unknown }) {
  if (res.stop_reason === "refusal") throw new Error("The model declined this request (refusal).");
  if (res.stop_reason === "max_tokens") throw new Error("The model hit max_tokens before finishing.");
}

/** One structured call: returns data validated against the Zod schema. */
export async function structured<S extends z.ZodType>(
  sink: UsageSink,
  schema: S,
  args: { system: string; prompt: string; maxTokens?: number; effort?: "low" | "medium" | "high" | "xhigh" },
): Promise<z.infer<S>> {
  await assertBudget();
  const client = await getClient();
  const res = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: args.maxTokens ?? 16000,
    betas: [FALLBACK_BETA],
    fallbacks: "default",
    output_config: { effort: args.effort ?? "medium", format: betaZodOutputFormat(schema) },
    system: args.system,
    messages: [{ role: "user", content: args.prompt }],
  });
  sink.addUsage(res.usage.input_tokens, res.usage.output_tokens);
  checkStop(res);
  if (res.parsed_output == null) throw new Error("Model output did not match the expected schema.");
  return res.parsed_output as z.infer<S>;
}

export interface WebSource {
  url: string;
  title: string;
  citedText?: string;
}

/**
 * Research with Anthropic's server-side web search. Returns the model's notes plus
 * every source it actually retrieved, so later steps can only cite real URLs.
 */
export async function webResearch(
  sink: UsageSink,
  args: { system: string; prompt: string; maxSearches: number },
): Promise<{ notes: string; sources: WebSource[] }> {
  await assertBudget();
  const client = await getClient();
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: args.prompt }];
  const sources = new Map<string, WebSource>();
  let notes = "";

  for (let turn = 0; turn < 4; turn++) {
    const stream = client.beta.messages.stream({
      model: MODEL,
      max_tokens: 32000,
      betas: [FALLBACK_BETA],
      fallbacks: "default",
      output_config: { effort: "medium" },
      system: args.system,
      tools: [{ type: "web_search_20260318", name: "web_search", max_uses: args.maxSearches }],
      messages,
    });
    const res = await stream.finalMessage();
    sink.addUsage(res.usage.input_tokens, res.usage.output_tokens);
    if (res.stop_reason === "refusal") throw new Error("The model declined this research request.");

    for (const block of res.content) {
      if (block.type === "web_search_tool_result" && Array.isArray(block.content)) {
        for (const r of block.content) {
          if (r.type === "web_search_result") sources.set(r.url, { url: r.url, title: r.title });
        }
      } else if (block.type === "text") {
        notes += block.text;
        for (const c of block.citations ?? []) {
          if (c.type === "web_search_result_location") {
            const existing = sources.get(c.url) ?? { url: c.url, title: c.title ?? c.url };
            existing.citedText = [existing.citedText, c.cited_text].filter(Boolean).join(" … ").slice(0, 1500);
            sources.set(c.url, existing);
          }
        }
      }
    }
    if (res.stop_reason !== "pause_turn") break;
    // Long searches can pause the turn; resend to let the server continue.
    messages.push({ role: "assistant", content: res.content });
  }
  return { notes: notes.trim(), sources: [...sources.values()] };
}

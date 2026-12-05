import { db } from "./db";
import type { Prisma } from "@prisma/client";

export type AgentState = "running" | "paused" | "stopped";

export interface ScheduleSlot {
  time: string; // "HH:MM" in the configured timezone
  theme: string;
}

export interface EngineSettings {
  agentState: AgentState;
  timezone: string;
  schedule: ScheduleSlot[];
  dailyTokenBudget: number; // combined input+output tokens per day across all agents
  maxWebSearchesPerArticle: number;
  topicBacklogTarget: number; // keep at least this many suggested topics per site
  auditIntervalDays: number;
}

export const DEFAULT_SETTINGS: EngineSettings = {
  agentState: "stopped",
  timezone: "Africa/Lagos",
  schedule: [
    { time: "07:00", theme: "AI Agents and Agentic AI" },
    { time: "09:30", theme: "Software Engineering and SaaS Development" },
    { time: "12:00", theme: "SEO, GEO and Digital Visibility" },
    { time: "14:30", theme: "Business Automation and Enterprise Technology" },
    { time: "17:00", theme: "Technology Entrepreneurship and Innovation" },
    { time: "20:00", theme: "Practical Tutorials, Industry Insights and Case Studies" },
  ],
  dailyTokenBudget: 3_000_000,
  maxWebSearchesPerArticle: 6,
  topicBacklogTarget: 12,
  auditIntervalDays: 7,
};

export async function getSettings(): Promise<EngineSettings> {
  const row = await db.setting.findUnique({ where: { key: "engine" } });
  return { ...DEFAULT_SETTINGS, ...((row?.value as Partial<EngineSettings>) ?? {}) };
}

export async function updateSettings(patch: Partial<EngineSettings>): Promise<EngineSettings> {
  const next = { ...(await getSettings()), ...patch };
  await db.setting.upsert({
    where: { key: "engine" },
    create: { key: "engine", value: next as unknown as Prisma.InputJsonValue },
    update: { value: next as unknown as Prisma.InputJsonValue },
  });
  return next;
}

/** Current wall-clock parts in the configured timezone. */
export function zonedNow(timezone: string, now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

// Spam protection for the public lead intake. No captcha, no extra tables.
import { db } from "./db";

export const MAX_BODY_BYTES = 20_000;
const WINDOW_MS = 60 * 60_000;
const PER_IP_PER_HOUR = 5;
const PER_EMAIL_PER_HOUR = 3;
const GLOBAL_PER_HOUR = 60; // counted in the database, so it holds across server instances

// Per-IP counts live in memory: best effort only on serverless hosts.
const hits = new Map<string, number[]>();

export function clientIp(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}

export function ipLimited(ip: string, now = Date.now()) {
  if (hits.size > 5000) hits.clear();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent.slice(-PER_IP_PER_HOUR - 1));
  return recent.length > PER_IP_PER_HOUR;
}

/** "duplicate" = already stored recently; "limited" = too many; null = accept. */
export async function checkStored(email?: string, message?: string): Promise<"duplicate" | "limited" | null> {
  const hourAgo = new Date(Date.now() - WINDOW_MS);
  if (email) {
    const dayAgo = new Date(Date.now() - 24 * WINDOW_MS);
    const same = await db.lead.findMany({ where: { email, createdAt: { gte: dayAgo } }, select: { message: true, createdAt: true } });
    if (same.some((l) => (l.message ?? "") === (message ?? ""))) return "duplicate";
    if (same.filter((l) => l.createdAt >= hourAgo).length >= PER_EMAIL_PER_HOUR) return "limited";
  }
  if ((await db.lead.count({ where: { createdAt: { gte: hourAgo } } })) >= GLOBAL_PER_HOUR) return "limited";
  return null;
}

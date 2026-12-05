import { NextResponse } from "next/server";
import { orchestratorTick } from "@/lib/crm/agents/orchestrator";
import { processJobs } from "@/lib/crm/dispatcher";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Hit every 1–5 minutes by Vercel Cron (Authorization: Bearer $CRON_SECRET) or any external
// scheduler. Runs the orchestrator, then processes jobs for up to ~4 minutes.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const tick = await orchestratorTick();
  const ran = await processJobs(`cron:${Date.now()}`, 230_000);
  return NextResponse.json({ ...tick, ran });
}

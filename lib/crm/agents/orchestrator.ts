import { db } from "../db";
import { enqueue, recoverStaleJobs } from "../queue";
import { getSettings, zonedNow } from "../settings";

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/**
 * Chief Visibility Strategist. Cheap and idempotent: safe to call every minute.
 * Creates work only while the agent is running.
 */
export async function orchestratorTick() {
  const recovered = await recoverStaleJobs();
  const s = await getSettings();
  if (s.agentState !== "running") return { state: s.agentState, recovered, queued: 0 };

  const { date, time } = zonedNow(s.timezone);
  const nowMin = minutes(time);
  const dayNum = Math.floor(Date.now() / 86400_000);
  const sites = await db.website.findMany({ where: { status: "ACTIVE" } });
  let queued = 0;
  const q = async (...args: Parameters<typeof enqueue>) => {
    const job = await enqueue(...args);
    if (job.createdAt.getTime() > Date.now() - 5000) queued++;
  };

  for (const w of sites) {
    // Publishing slots: the site's first N slots of the shared schedule. Only slots that fell due
    // within the last 3 hours are filled, so starting the agent late doesn't trigger a burst.
    for (const slot of s.schedule.slice(0, w.articlesPerDay)) {
      const due = minutes(slot.time);
      if (nowMin >= due && nowMin - due <= 180) {
        const slotKey = `slot:${w.id}:${date}:${slot.time}`;
        await q("pipeline.slot", { websiteId: w.id, slotKey, theme: slot.theme }, { websiteId: w.id, idempotencyKey: slotKey, priority: 5 });
      }
    }

    // Keep a topic backlog ready (at most one discovery run per site per day from here).
    if (w.articlesPerDay > 0) {
      const backlog = await db.topic.count({ where: { websiteId: w.id, status: { in: ["SUGGESTED", "APPROVED"] } } });
      if (backlog < s.topicBacklogTarget) await q("topics.discover", { websiteId: w.id }, { websiteId: w.id, idempotencyKey: `discover:${w.id}:${date}` });
    }

    // Daily analytics after 03:00; refresh analysis follows weekly.
    if ((w.gscProperty || w.ga4PropertyId) && nowMin >= 180) {
      await q("analytics.sync", { websiteId: w.id }, { websiteId: w.id, idempotencyKey: `analytics:${w.id}:${date}` });
      if (dayNum % 7 === 0) await q("content.refresh", { websiteId: w.id }, { websiteId: w.id, idempotencyKey: `refresh:${w.id}:${date}`, runAt: new Date(Date.now() + 30 * 60_000) });
    }

    // Technical audit every N days.
    await q("audit.run", { websiteId: w.id }, { websiteId: w.id, idempotencyKey: `audit:${w.id}:${Math.floor(dayNum / s.auditIntervalDays)}` });
  }

  // Scheduled publications that are now due.
  const due = await db.article.findMany({ where: { status: "SCHEDULED", scheduledFor: { lte: new Date() } }, select: { id: true, websiteId: true, scheduledFor: true } });
  for (const a of due)
    await q("article.publish", { articleId: a.id }, { websiteId: a.websiteId, idempotencyKey: `publish:${a.id}:${a.scheduledFor!.getTime()}`, priority: 10 });

  return { state: s.agentState, recovered, queued };
}

import { Prisma } from "@prisma/client";
import { db } from "./db";

export interface EnqueueOptions {
  runAt?: Date;
  priority?: number;
  maxAttempts?: number;
  /** Jobs with the same key are created once; later enqueues return the existing job. */
  idempotencyKey?: string;
  websiteId?: string;
}

export async function enqueue(type: string, payload: Prisma.InputJsonValue, opts: EnqueueOptions = {}) {
  try {
    return await db.job.create({
      data: {
        type,
        payload,
        runAt: opts.runAt ?? new Date(),
        priority: opts.priority ?? 0,
        maxAttempts: opts.maxAttempts ?? 3,
        idempotencyKey: opts.idempotencyKey,
        websiteId: opts.websiteId,
      },
    });
  } catch (e) {
    if (opts.idempotencyKey && e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return db.job.findUniqueOrThrow({ where: { idempotencyKey: opts.idempotencyKey } });
    }
    throw e;
  }
}

/** Atomically claim the next runnable job (MySQL 8 SKIP LOCKED). */
export async function claimNext(workerId: string, minPriority = -1000) {
  return db.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM Job
      WHERE status = 'QUEUED' AND runAt <= NOW(3) AND priority >= ${minPriority}
      ORDER BY priority DESC, runAt ASC
      LIMIT 1
      FOR UPDATE SKIP LOCKED`;
    if (rows.length === 0) return null;
    return tx.job.update({
      where: { id: rows[0].id },
      data: { status: "RUNNING", lockedAt: new Date(), lockedBy: workerId, attempts: { increment: 1 } },
    });
  });
}

export async function completeJob(id: string, result?: Prisma.InputJsonValue) {
  await db.job.update({
    where: { id },
    data: { status: "SUCCEEDED", result, finishedAt: new Date(), lockedAt: null, lockedBy: null },
  });
}

/** Retry with exponential backoff (1m, 4m, 16m…) until maxAttempts, then mark FAILED. */
export async function failJob(id: string, error: string, opts: { retryable?: boolean } = {}) {
  const job = await db.job.findUniqueOrThrow({ where: { id } });
  const retry = opts.retryable !== false && job.attempts < job.maxAttempts;
  await db.job.update({
    where: { id },
    data: retry
      ? {
          status: "QUEUED",
          lastError: error,
          lockedAt: null,
          lockedBy: null,
          runAt: new Date(Date.now() + 60_000 * Math.pow(4, job.attempts - 1)),
        }
      : { status: "FAILED", lastError: error, finishedAt: new Date(), lockedAt: null, lockedBy: null },
  });
  return retry;
}

/** Requeue jobs whose worker died mid-run. */
export async function recoverStaleJobs(olderThanMinutes = 15) {
  const cutoff = new Date(Date.now() - olderThanMinutes * 60_000);
  const res = await db.job.updateMany({
    where: { status: "RUNNING", lockedAt: { lt: cutoff } },
    data: { status: "QUEUED", lockedAt: null, lockedBy: null, lastError: "Recovered after worker timeout" },
  });
  return res.count;
}

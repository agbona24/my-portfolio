import { db } from "./db";
import type { Prisma } from "@prisma/client";

export async function audit(userId: string | null, action: string, entity: string, entityId?: string, detail?: Prisma.InputJsonValue) {
  await db.auditLog.create({ data: { userId, action, entity, entityId, detail } });
}

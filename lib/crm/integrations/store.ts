import { db } from "../db";
import { decryptJson } from "../crypto";

/** Decrypted credentials for a provider (website-scoped first, then global). */
export async function getCredentials(providerId: string, websiteId?: string | null) {
  const row =
    (websiteId ? await db.integration.findFirst({ where: { provider: providerId, websiteId } }) : null) ??
    (await db.integration.findFirst({ where: { provider: providerId, websiteId: null } }));
  if (!row || row.status !== "CONNECTED") return null;
  return { row, creds: decryptJson<Record<string, string>>(row.credentials) ?? {} };
}

export async function markSynced(integrationId: string, error?: string) {
  await db.integration.update({
    where: { id: integrationId },
    data: error ? { lastError: error, status: "ERROR" } : { lastSyncAt: new Date(), lastSuccessAt: new Date(), lastError: null },
  });
}

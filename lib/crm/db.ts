import { PrismaClient } from "@prisma/client";
import { databaseUrl } from "./db-url";

const globalForPrisma = globalThis as unknown as { crmPrisma?: PrismaClient };

function create() {
  let url: string | undefined;
  try {
    url = databaseUrl();
  } catch {
    // Not configured (e.g. during a build without DB env). Queries will fail with a clear error.
    url = undefined;
  }
  return new PrismaClient(url ? { datasourceUrl: url } : undefined);
}

export const db = globalForPrisma.crmPrisma ?? create();

if (process.env.NODE_ENV !== "production") globalForPrisma.crmPrisma = db;

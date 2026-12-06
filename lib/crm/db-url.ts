/**
 * Builds the MySQL connection string from the DB_* env vars (so the password can contain
 * any characters). DATABASE_URL is only a fallback for when the DB_* values are not set.
 */
export function databaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const { DB_HOST, DB_PORT = "3306", DB_USER, DB_PASSWORD = "", DB_NAME } = env;
  if (DB_HOST && DB_USER && DB_NAME) {
    return `mysql://${encodeURIComponent(DB_USER)}:${encodeURIComponent(DB_PASSWORD)}@${DB_HOST}:${DB_PORT}/${encodeURIComponent(DB_NAME)}`;
  }
  if (env.DATABASE_URL) return env.DATABASE_URL;
  throw new Error("Database not configured: set DB_HOST, DB_USER, DB_PASSWORD and DB_NAME.");
}

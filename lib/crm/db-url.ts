/**
 * Builds the MySQL connection string from DB_* parts (so the password can contain
 * any characters), or uses DATABASE_URL if it is set directly.
 */
export function databaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  if (env.DATABASE_URL) return env.DATABASE_URL;
  const { DB_HOST, DB_PORT = "3306", DB_USER, DB_PASSWORD = "", DB_NAME } = env;
  if (!DB_HOST || !DB_USER || !DB_NAME) {
    throw new Error("Database not configured: set DB_HOST, DB_USER, DB_PASSWORD and DB_NAME (or DATABASE_URL).");
  }
  return `mysql://${encodeURIComponent(DB_USER)}:${encodeURIComponent(DB_PASSWORD)}@${DB_HOST}:${DB_PORT}/${encodeURIComponent(DB_NAME)}`;
}

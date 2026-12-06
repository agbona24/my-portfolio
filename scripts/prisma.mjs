// Runs the Prisma CLI with DATABASE_URL assembled from DB_* vars in .env.
// Usage: npm run db -- migrate deploy
import { spawnSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";

// .env.local overrides .env (same precedence as Next.js).
for (const file of [".env.local", ".env"]) {
  if (!existsSync(file)) continue;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^"(.*)"$/, "$1").replace(/^'(.*)'$/, "$1");
  }
}
// DB_* values win; DATABASE_URL is only used when they are not set.
{
  const { DB_HOST, DB_PORT = "3306", DB_USER, DB_PASSWORD = "", DB_NAME } = process.env;
  if (DB_HOST && DB_USER && DB_NAME) {
    process.env.DATABASE_URL = `mysql://${encodeURIComponent(DB_USER)}:${encodeURIComponent(DB_PASSWORD)}@${DB_HOST}:${DB_PORT}/${encodeURIComponent(DB_NAME)}`;
  } else if (!process.env.DATABASE_URL) {
    console.error("Set DB_HOST, DB_USER, DB_PASSWORD and DB_NAME in .env");
    process.exit(1);
  }
}
const r = spawnSync("npx", ["prisma", ...process.argv.slice(2)], { stdio: "inherit", env: process.env });
process.exit(r.status ?? 1);

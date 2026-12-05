// Create or reset a command-centre user.
// Usage: npm run crm:create-user -- you@example.com "Your Name" OWNER
// The password is read from the terminal (not stored in shell history).
import "./load-env";
import { createInterface } from "readline";
import bcrypt from "bcryptjs";
import { db } from "../lib/crm/db";

async function ask(q: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((r) => rl.question(q, (a) => (rl.close(), r(a))));
}

async function main() {
  const [email, name = "Owner", role = "OWNER"] = process.argv.slice(2);
  if (!email || !["OWNER", "EDITOR", "VIEWER"].includes(role)) {
    console.error('Usage: npm run crm:create-user -- email "Name" OWNER|EDITOR|VIEWER');
    process.exit(1);
  }
  const pw = await ask("Password (min 12 chars): ");
  if (pw.length < 12) throw new Error("Password must be at least 12 characters.");
  const passwordHash = await bcrypt.hash(pw, 12);
  const user = await db.user.upsert({
    where: { email: email.toLowerCase() },
    create: { email: email.toLowerCase(), name, role: role as "OWNER", passwordHash },
    update: { name, role: role as "OWNER", passwordHash },
  });
  console.log(`Saved ${user.email} (${user.role}). Sign in at /crm/login`);
  await db.$disconnect();
}
main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});

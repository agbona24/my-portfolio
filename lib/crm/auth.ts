import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import type { Role } from "@prisma/client";
import { db } from "./db";

const COOKIE = "crm_session";
const RANK: Record<Role, number> = { VIEWER: 1, EDITOR: 2, OWNER: 3 };

function secret() {
  const s = process.env.CRM_SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("CRM_SESSION_SECRET must be set (at least 32 characters).");
  return new TextEncoder().encode(s);
}

export type SessionUser = { id: string; email: string; name: string; role: Role };

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 12);
}

let dummyHash: string | null = null;

export async function verifyLogin(email: string, password: string): Promise<SessionUser | null> {
  const user = await db.user.findUnique({ where: { email: email.toLowerCase().trim() } });
  // Compare against a dummy hash when the user doesn't exist to keep timing uniform.
  dummyHash ??= await bcrypt.hash("timing-equaliser", 12);
  const ok = await bcrypt.compare(password, user?.passwordHash ?? dummyHash);
  if (!user || !ok) return null;
  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  return { id: user.id, email: user.email, name: user.name, role: user.role };
}

export async function createSession(user: SessionUser) {
  const token = await new SignJWT({ role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export async function getUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub) return null;
    // Re-read the user so role changes and deletions take effect immediately.
    const user = await db.user.findUnique({ where: { id: payload.sub } });
    return user ? { id: user.id, email: user.email, name: user.name, role: user.role } : null;
  } catch {
    return null;
  }
}

/** For pages: redirects to login. */
export async function requirePageUser(min: Role = "VIEWER"): Promise<SessionUser> {
  const user = await getUser();
  if (!user) redirect("/crm/login");
  if (RANK[user.role] < RANK[min]) redirect("/crm?denied=1");
  return user;
}

/** For server actions and API routes: throws. */
export async function requireUser(min: Role = "VIEWER"): Promise<SessionUser> {
  const user = await getUser();
  if (!user) throw new Error("Not signed in");
  if (RANK[user.role] < RANK[min]) throw new Error(`Requires ${min} role`);
  return user;
}

export function can(user: SessionUser, min: Role) {
  return RANK[user.role] >= RANK[min];
}

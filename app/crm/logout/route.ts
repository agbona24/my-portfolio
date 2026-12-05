import { NextResponse } from "next/server";
import { destroySession } from "@/lib/crm/auth";

export async function POST(req: Request) {
  await destroySession();
  return NextResponse.redirect(new URL("/crm/login", req.url), { status: 303 });
}

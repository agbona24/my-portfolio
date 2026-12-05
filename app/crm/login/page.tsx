import { redirect } from "next/navigation";
import { getUser } from "@/lib/crm/auth";
import { login } from "../actions";
import { ActionForm } from "@/components/crm/forms";
import { input, label } from "@/components/crm/ui";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getUser()) redirect("/crm");
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-violet-50 to-white px-4">
      <div className="w-full max-w-sm rounded-2xl border border-violet-100 bg-white p-8 shadow-sm">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-violet-600">AI Visibility</div>
        <h1 className="mb-6 text-xl font-semibold text-slate-900">Command Centre</h1>
        <ActionForm action={login} submit="Sign in">
          <div>
            <label className={label} htmlFor="email">Email</label>
            <input id="email" name="email" type="email" autoComplete="username" required className={input} />
          </div>
          <div>
            <label className={label} htmlFor="password">Password</label>
            <input id="password" name="password" type="password" autoComplete="current-password" required className={input} />
          </div>
        </ActionForm>
      </div>
    </div>
  );
}

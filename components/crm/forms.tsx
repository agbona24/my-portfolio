"use client";

import { useActionState, useState, useTransition, type ReactNode } from "react";
import type { ActionResult } from "@/app/crm/actions";
import { btn } from "./ui";

export function ActionForm({
  action,
  children,
  submit = "Save",
  className = "space-y-4",
  resetOnSuccess = false,
}: {
  action: (prev: ActionResult, f: FormData) => Promise<ActionResult>;
  children: ReactNode;
  submit?: string;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [key, setKey] = useState(0);
  return (
    <form
      key={resetOnSuccess && state?.ok ? key : undefined}
      action={async (f) => {
        await formAction(f);
        if (resetOnSuccess) setKey((k) => k + 1);
      }}
      className={className}
    >
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={btn.primary}>
          {pending ? "Working…" : submit}
        </button>
        {state && <Msg r={state} />}
      </div>
    </form>
  );
}

function Msg({ r }: { r: NonNullable<ActionResult> }) {
  return <span className={`text-sm ${r.ok ? "text-emerald-700" : "text-rose-700"}`}>{r.message}</span>;
}

/** One-click server action with optional confirmation and inline result. */
export function ActionButton({
  run,
  children,
  variant = "secondary",
  confirm,
}: {
  run: () => Promise<ActionResult | void>;
  children: ReactNode;
  variant?: keyof typeof btn;
  confirm?: string;
}) {
  const [pending, start] = useTransition();
  const [res, setRes] = useState<ActionResult | void>(null);
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        disabled={pending}
        className={btn[variant]}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          start(async () => {
            try {
              setRes(await run());
            } catch (e) {
              if (e instanceof Error && e.message.includes("NEXT_REDIRECT")) throw e;
              setRes({ ok: false, message: e instanceof Error ? e.message : "Failed" });
            }
          });
        }}
      >
        {pending ? "…" : children}
      </button>
      {res ? <Msg r={res} /> : null}
    </span>
  );
}

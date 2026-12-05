"use client";

import { useState } from "react";
import type { ArticleStatus } from "@prisma/client";
import { articleAction } from "../../../actions";
import { ActionButton } from "@/components/crm/forms";
import { btn, input } from "@/components/crm/ui";

export default function ArticleActions({ id, status }: { id: string; status: ArticleStatus }) {
  const [when, setWhen] = useState("");
  const published = status === "PUBLISHED";
  const busy = status === "RESEARCHING" || status === "PUBLISHING";
  return (
    <div className="mb-6 flex flex-wrap items-center gap-2 rounded-2xl border border-violet-100 bg-violet-50/40 p-3">
      {!published && !busy && (
        <>
          <ActionButton variant="primary" confirm="Publish this article to the live website now?" run={() => articleAction(id, "publish")}>Publish now</ActionButton>
          <span className="inline-flex items-center gap-2">
            <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className={`${input} w-auto py-1.5`} aria-label="Schedule for" />
            <ActionButton run={() => articleAction(id, "approve", when ? new Date(when).toISOString() : undefined)}>{when ? "Schedule" : "Approve"}</ActionButton>
          </span>
          <ActionButton run={() => articleAction(id, "reject")}>Reject</ActionButton>
          <ActionButton run={() => articleAction(id, "regenerate")} confirm="Rewrite the draft from the research? Your edits are kept in revisions.">Regenerate</ActionButton>
        </>
      )}
      {!busy && <ActionButton run={() => articleAction(id, "optimize")}>Re-optimise</ActionButton>}
      {!busy && !published && <ActionButton run={() => articleAction(id, "regate")}>Re-run quality gate</ActionButton>}
      {!published && !busy && (
        <ActionButton variant="danger" confirm="Delete this article permanently?" run={() => articleAction(id, "delete")}>Delete</ActionButton>
      )}
      {busy && <span className={btn.ghost}>Agents are working on this article…</span>}
    </div>
  );
}

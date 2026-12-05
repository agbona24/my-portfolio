import { db } from "@/lib/crm/db";
import { getSettings } from "@/lib/crm/settings";
import { tokensUsedToday } from "@/lib/crm/llm";
import { AGENTS, agentName } from "@/lib/crm/agents/registry";
import { getUser, can } from "@/lib/crm/auth";
import { cancelJob, retryJob, runTaskNow, setAgentState, startArticleNow } from "../../actions";
import { ActionButton, ActionForm } from "@/components/crm/forms";
import { Badge, Card, PageHeader, Tabs, fmtDate, input, label, timeAgo, td, th } from "@/components/crm/ui";

export default async function AgentControl({ searchParams }: { searchParams: Promise<{ view?: string; agent?: string; run?: string }> }) {
  const sp = await searchParams;
  const view = sp.view ?? "runs";
  const user = (await getUser())!;
  const editor = can(user, "EDITOR");
  const dayAgo = new Date(Date.now() - 86400_000);
  const [settings, tokens, sites, running, queuedCount, failedCount, doneToday, lastRun, runs, jobs, stats] = await Promise.all([
    getSettings(),
    tokensUsedToday(),
    db.website.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, domain: true } }),
    db.job.findMany({ where: { status: "RUNNING" }, orderBy: { lockedAt: "desc" } }),
    db.job.count({ where: { status: "QUEUED" } }),
    db.job.count({ where: { status: "FAILED", finishedAt: { gte: dayAgo } } }),
    db.job.count({ where: { status: "SUCCEEDED", finishedAt: { gte: dayAgo } } }),
    db.agentRun.findFirst({ orderBy: { startedAt: "desc" } }),
    db.agentRun.findMany({
      where: sp.agent ? { agent: sp.agent } : {},
      orderBy: { startedAt: "desc" },
      take: 60,
      include: { website: { select: { domain: true } } },
    }),
    db.job.findMany({ where: { status: { in: ["QUEUED", "FAILED", "RUNNING"] } }, orderBy: [{ status: "asc" }, { runAt: "asc" }], take: 80 }),
    db.agentRun.groupBy({ by: ["agent", "status"], where: { startedAt: { gte: new Date(Date.now() - 7 * 86400_000) } }, _count: true }),
  ]);
  const nextJob = await db.job.findFirst({ where: { status: "QUEUED" }, orderBy: { runAt: "asc" } });
  const detail = sp.run ? await db.agentRun.findUnique({ where: { id: sp.run }, include: { logs: { orderBy: { createdAt: "asc" } } } }) : null;
  const siteName = (id?: string | null) => sites.find((s) => s.id === id)?.domain ?? "—";

  return (
    <>
      <PageHeader
        title="Agent Control"
        subtitle="Start, pause and inspect the autonomous agents."
        actions={
          editor && (
            <>
              {settings.agentState !== "running" && <ActionButton variant="primary" run={setAgentState.bind(null, "running")}>{settings.agentState === "paused" ? "Resume" : "Start"} agent</ActionButton>}
              {settings.agentState === "running" && <ActionButton run={setAgentState.bind(null, "paused")}>Pause</ActionButton>}
              {settings.agentState !== "stopped" && (
                <ActionButton variant="danger" confirm="Stop the agent and cancel all queued jobs?" run={setAgentState.bind(null, "stopped")}>
                  Stop
                </ActionButton>
              )}
            </>
          )
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        {[
          ["Status", <Badge key="s" status={settings.agentState} />],
          ["Current task", running[0] ? `${running[0].type} · ${siteName(running[0].websiteId)}` : "Idle"],
          ["Done (24h)", doneToday],
          ["Pending", queuedCount],
          ["Failed (24h)", failedCount],
          ["Tokens today", `${(tokens / 1000).toFixed(0)}k / ${(settings.dailyTokenBudget / 1000).toFixed(0)}k`],
        ].map(([l, v]) => (
          <div key={String(l)} className="rounded-2xl border border-violet-100 p-4">
            <div className="text-xs text-slate-500">{l}</div>
            <div className="mt-1 truncate text-sm font-semibold text-slate-900">{v}</div>
          </div>
        ))}
      </div>
      <div className="mt-2 text-xs text-slate-500">
        Last activity {timeAgo(lastRun?.startedAt)} · Next queued: {nextJob ? `${nextJob.type} ${timeAgo(nextJob.runAt)}` : "none"}. Paused/stopped agents still run tasks you start manually.
      </div>

      {editor && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Card title="Run a task now">
            <ActionForm action={runTaskNow} submit="Run now" className="grid gap-3 sm:grid-cols-3 sm:items-end">
              <div>
                <label className={label}>Task</label>
                <select name="type" className={input}>
                  <option value="topics.discover">Discover topics</option>
                  <option value="audit.run">Technical SEO audit</option>
                  <option value="analytics.sync">Sync analytics</option>
                  <option value="content.refresh">Find refresh opportunities</option>
                </select>
              </div>
              <div>
                <label className={label}>Website</label>
                <select name="websiteId" className={input}>
                  {sites.map((s) => <option key={s.id} value={s.id}>{s.domain}</option>)}
                </select>
              </div>
            </ActionForm>
          </Card>
          <Card title="Generate an article now">
            <ActionForm action={startArticleNow} submit="Generate" className="grid gap-3 sm:grid-cols-2 sm:items-end">
              <div>
                <label className={label}>Website (uses its best approved topic)</label>
                <select name="websiteId" className={input}>
                  {sites.map((s) => <option key={s.id} value={s.id}>{s.domain}</option>)}
                </select>
              </div>
            </ActionForm>
          </Card>
        </div>
      )}

      <div className="mt-6">
        <Tabs
          active={`/crm/agents?view=${view}`}
          tabs={[
            { href: "runs", label: "Execution history" },
            { href: "queue", label: "Queue", count: jobs.length },
            { href: "agents", label: "Agents", count: AGENTS.length },
          ].map((t) => ({ ...t, href: `/crm/agents?view=${t.href}` }))}
        />
      </div>

      {view === "agents" && (
        <div className="grid gap-4 md:grid-cols-2">
          {AGENTS.map((a) => {
            const st = stats.filter((s) => s.agent === a.id);
            const n = (k: string) => st.find((s) => s.status === k)?._count ?? 0;
            return (
              <Card key={a.id}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-medium text-slate-900">{a.name}</div>
                    <div className="mt-1 text-sm text-slate-600">{a.responsibilities}</div>
                  </div>
                  <Badge status={a.active ? "ACTIVE" : "NOT_CONFIGURED"}>{a.active ? "Active" : `Phase ${a.phase}`}</Badge>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-500">
                  <dt>Inputs</dt><dd className="text-slate-700">{a.inputs.join(", ")}</dd>
                  <dt>Outputs</dt><dd className="text-slate-700">{a.outputs.join(", ")}</dd>
                  <dt>Tools</dt><dd className="text-slate-700">{a.tools.join(", ")}</dd>
                  <dt>Limits</dt><dd className="text-slate-700">{a.limits}</dd>
                  <dt>Last 7 days</dt><dd className="text-slate-700">{n("SUCCEEDED")} ok · {n("FAILED")} failed · {n("SKIPPED")} skipped</dd>
                </dl>
                <a href={`/crm/agents?view=runs&agent=${a.id}`} className="mt-3 inline-block text-xs text-violet-700">View runs →</a>
              </Card>
            );
          })}
        </div>
      )}

      {view === "queue" && (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr><th className={th}>Job</th><th className={th}>Website</th><th className={th}>Status</th><th className={th}>Run at</th><th className={th}>Attempts</th><th className={th}>Error</th><th /></tr></thead>
              <tbody>
                {jobs.map((j) => (
                  <tr key={j.id} className="border-t border-violet-50 align-top">
                    <td className={td}>{j.type}</td>
                    <td className={td}>{siteName(j.websiteId)}</td>
                    <td className={td}><Badge status={j.status} /></td>
                    <td className={td}>{fmtDate(j.runAt)}</td>
                    <td className={td}>{j.attempts}/{j.maxAttempts}</td>
                    <td className={`${td} max-w-xs text-xs text-rose-700`}>{j.lastError}</td>
                    <td className={td}>
                      {editor && j.status === "FAILED" && <ActionButton variant="ghost" run={retryJob.bind(null, j.id)}>Retry</ActionButton>}
                      {editor && j.status === "QUEUED" && <ActionButton variant="ghost" run={cancelJob.bind(null, j.id)}>Cancel</ActionButton>}
                    </td>
                  </tr>
                ))}
                {jobs.length === 0 && <tr><td className={td} colSpan={7}>Queue is empty.</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {view === "runs" && (
        <div className="grid gap-6 lg:grid-cols-5">
          <Card className="lg:col-span-3" title={sp.agent ? agentName(sp.agent) : "All agents"}>
            <ul className="divide-y divide-violet-50">
              {runs.map((r) => (
                <li key={r.id}>
                  <a href={`/crm/agents?view=runs${sp.agent ? `&agent=${sp.agent}` : ""}&run=${r.id}`} className={`block px-1 py-2.5 hover:bg-violet-50/50 ${sp.run === r.id ? "bg-violet-50" : ""}`}>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm text-slate-800">{r.summary ?? agentName(r.agent)}</span>
                      <Badge status={r.status} />
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {agentName(r.agent)} · {r.website?.domain ?? "global"} · {timeAgo(r.startedAt)}
                      {r.inputTokens + r.outputTokens > 0 && ` · ${((r.inputTokens + r.outputTokens) / 1000).toFixed(1)}k tokens`}
                    </div>
                  </a>
                </li>
              ))}
              {runs.length === 0 && <li className="py-6 text-sm text-slate-400">No runs yet.</li>}
            </ul>
          </Card>
          <Card className="lg:col-span-2" title="Run detail">
            {!detail ? (
              <div className="text-sm text-slate-400">Select a run to inspect its input, output and logs.</div>
            ) : (
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-2"><Badge status={detail.status} /> <span className="text-slate-600">{agentName(detail.agent)}</span></div>
                <div className="text-xs text-slate-500">
                  Started {fmtDate(detail.startedAt)} · finished {fmtDate(detail.finishedAt)} · {detail.inputTokens.toLocaleString()} in / {detail.outputTokens.toLocaleString()} out tokens
                </div>
                {detail.error && <pre className="whitespace-pre-wrap rounded-lg bg-rose-50 p-3 text-xs text-rose-800">{detail.error}</pre>}
                <div>
                  <div className="mb-1 text-xs font-medium text-slate-500">Logs</div>
                  <ul className="space-y-1">
                    {detail.logs.map((l) => (
                      <li key={l.id} className="text-xs text-slate-700"><span className="text-slate-400">{fmtDate(l.createdAt)}</span> {l.message}</li>
                    ))}
                  </ul>
                </div>
                {detail.input != null && (
                  <details><summary className="cursor-pointer text-xs text-violet-700">Input</summary><pre className="mt-1 max-h-48 overflow-auto rounded-lg bg-slate-50 p-2 text-[11px]">{JSON.stringify(detail.input, null, 2)}</pre></details>
                )}
                {detail.output != null && (
                  <details><summary className="cursor-pointer text-xs text-violet-700">Output</summary><pre className="mt-1 max-h-48 overflow-auto rounded-lg bg-slate-50 p-2 text-[11px]">{JSON.stringify(detail.output, null, 2)}</pre></details>
                )}
              </div>
            )}
          </Card>
        </div>
      )}
    </>
  );
}

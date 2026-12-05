import { db } from "@/lib/crm/db";
import { getUser, can } from "@/lib/crm/auth";
import { PROVIDERS } from "@/lib/crm/integrations/registry";
import { removeIntegration, saveIntegration, testIntegration } from "../../actions";
import { ActionButton, ActionForm } from "@/components/crm/forms";
import { Badge, Card, PageHeader, fmtDate, input, label } from "@/components/crm/ui";

export default async function Integrations() {
  const user = (await getUser())!;
  const owner = can(user, "OWNER");
  const [rows, sites] = await Promise.all([
    db.integration.findMany({ include: { website: { select: { domain: true } } } }), // credentials are never sent to the page
    db.website.findMany({ select: { id: true, domain: true }, orderBy: { name: "asc" } }),
  ]);
  const groups = [...new Set(PROVIDERS.map((p) => p.group))];
  return (
    <>
      <PageHeader title="Integrations" subtitle="Credentials are encrypted at rest and never shown again after saving. Leave a secret blank to keep the stored value." />
      {groups.map((g) => (
        <div key={g} className="mb-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">{g}</h2>
          <div className="grid gap-4 lg:grid-cols-2">
            {PROVIDERS.filter((p) => p.group === g).map((p) => {
              const existing = rows.filter((r) => r.provider === p.id);
              return (
                <Card key={p.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-medium text-slate-900">{p.name}</div>
                      <p className="mt-1 text-sm text-slate-600">{p.description}</p>
                      {p.docsUrl && <a href={p.docsUrl} target="_blank" rel="noreferrer" className="text-xs text-violet-700">Where to get credentials →</a>}
                    </div>
                    {!p.available && <Badge status="NOT_CONFIGURED">Phase 5</Badge>}
                  </div>

                  {existing.map((r) => (
                    <div key={r.id} className="mt-4 rounded-xl border border-violet-100 bg-violet-50/30 p-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge status={r.status} />
                          {r.website && <span className="text-slate-600">{r.website.domain}</span>}
                        </div>
                        {owner && (
                          <div className="flex gap-1">
                            <ActionButton variant="ghost" run={testIntegration.bind(null, r.id)}>Test connection</ActionButton>
                            <ActionButton variant="ghost" confirm="Remove these credentials?" run={removeIntegration.bind(null, r.id)}>Remove</ActionButton>
                          </div>
                        )}
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        Last tested {fmtDate(r.lastTestedAt)} · last success {fmtDate(r.lastSuccessAt)}
                        {r.lastSyncAt && ` · last sync ${fmtDate(r.lastSyncAt)}`}
                      </div>
                      {r.lastError && <div className="mt-1 text-xs text-rose-700">{r.lastError}</div>}
                    </div>
                  ))}

                  {owner && (
                    <details className="mt-4" open={existing.length === 0 && p.available}>
                      <summary className="cursor-pointer text-sm text-violet-700">{existing.length ? "Update credentials" : "Connect"}</summary>
                      <div className="mt-3">
                        <ActionForm action={saveIntegration} submit="Save & test">
                          <input type="hidden" name="provider" value={p.id} />
                          {p.scope === "website" && (
                            <div>
                              <label className={label}>Website</label>
                              <select name="websiteId" className={input} required>
                                {sites.map((s) => <option key={s.id} value={s.id}>{s.domain}</option>)}
                              </select>
                            </div>
                          )}
                          {p.fields.map((f) => (
                            <div key={f.key}>
                              <label className={label}>{f.label}</label>
                              {f.multiline ? (
                                <textarea name={f.key} rows={5} className={`${input} font-mono text-xs`} placeholder={existing.length ? "•••••• (stored)" : f.placeholder} autoComplete="off" />
                              ) : (
                                <input name={f.key} type={f.secret ? "password" : "text"} className={input} placeholder={existing.length && f.secret ? "•••••• (stored)" : f.placeholder} autoComplete="off" />
                              )}
                            </div>
                          ))}
                        </ActionForm>
                      </div>
                    </details>
                  )}
                </Card>
              );
            })}
          </div>
        </div>
      ))}
    </>
  );
}

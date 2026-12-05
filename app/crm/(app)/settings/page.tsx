import { db } from "@/lib/crm/db";
import { requirePageUser } from "@/lib/crm/auth";
import { getSettings } from "@/lib/crm/settings";
import { deleteUser, saveEngineSettings, saveUser } from "../../actions";
import { ActionButton, ActionForm } from "@/components/crm/forms";
import { Card, PageHeader, fmtDate, input, label, td, th } from "@/components/crm/ui";

export default async function Settings() {
  const me = await requirePageUser("OWNER");
  const [s, users, log] = await Promise.all([
    getSettings(),
    db.user.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, email: true, name: true, role: true, lastLoginAt: true } }),
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 40, include: { user: { select: { name: true } } } }),
  ]);
  const slots = [...s.schedule, ...Array.from({ length: Math.max(0, 8 - s.schedule.length) }, () => ({ time: "", theme: "" }))];
  return (
    <>
      <PageHeader title="Settings" subtitle="Publishing schedule, limits, users and the audit log." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Publishing schedule & limits">
          <ActionForm action={saveEngineSettings} submit="Save settings">
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className={label}>Timezone (IANA)</label><input name="timezone" defaultValue={s.timezone} className={input} /></div>
              <div><label className={label}>Daily token budget (all agents)</label><input name="dailyTokenBudget" type="number" defaultValue={s.dailyTokenBudget} className={input} /></div>
              <div><label className={label}>Web searches per research run</label><input name="maxWebSearchesPerArticle" type="number" defaultValue={s.maxWebSearchesPerArticle} className={input} /></div>
              <div><label className={label}>Topic backlog target per site</label><input name="topicBacklogTarget" type="number" defaultValue={s.topicBacklogTarget} className={input} /></div>
              <div><label className={label}>Technical audit every N days</label><input name="auditIntervalDays" type="number" defaultValue={s.auditIntervalDays} className={input} /></div>
            </div>
            <div>
              <div className={label}>Daily slots — each website uses its first N slots (N = its articles/day). Clear a row to remove it.</div>
              <div className="space-y-2">
                {slots.map((slot, i) => (
                  <div key={i} className="flex gap-2">
                    <input name="slotTime" type="time" defaultValue={slot.time} className={`${input} w-32`} />
                    <input name="slotTheme" defaultValue={slot.theme} placeholder="Theme" className={input} />
                  </div>
                ))}
              </div>
            </div>
          </ActionForm>
        </Card>
        <div className="space-y-6">
          <Card title="Users & roles">
            <table className="mb-4 w-full">
              <thead><tr><th className={th}>User</th><th className={th}>Role</th><th className={th}>Last login</th><th /></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-t border-violet-50">
                    <td className={td}>{u.name}<div className="text-xs text-slate-500">{u.email}</div></td>
                    <td className={`${td} text-xs`}>{u.role.toLowerCase()}</td>
                    <td className={`${td} text-xs`}>{fmtDate(u.lastLoginAt)}</td>
                    <td className={td}>{u.id !== me.id && <ActionButton variant="ghost" confirm={`Remove ${u.email}?`} run={deleteUser.bind(null, u.id)}>Remove</ActionButton>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ActionForm action={saveUser} submit="Add / update user" resetOnSuccess>
              <div className="grid gap-3 sm:grid-cols-2">
                <div><label className={label}>Email</label><input name="email" type="email" className={input} required /></div>
                <div><label className={label}>Name</label><input name="name" className={input} /></div>
                <div><label className={label}>Role</label><select name="role" className={input}><option value="VIEWER">Viewer — read only</option><option value="EDITOR">Editor — approve & run</option><option value="OWNER">Owner — everything</option></select></div>
                <div><label className={label}>Password (min 12; blank keeps current)</label><input name="password" type="password" autoComplete="new-password" className={input} /></div>
              </div>
            </ActionForm>
          </Card>
          <Card title="Audit log">
            <ul className="max-h-80 space-y-1.5 overflow-y-auto text-xs">
              {log.map((l) => <li key={l.id} className="text-slate-600"><span className="text-slate-400">{fmtDate(l.createdAt)}</span> {l.user?.name ?? "system"} · {l.action}{l.entityId ? ` · ${l.entity}` : ""}</li>)}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}

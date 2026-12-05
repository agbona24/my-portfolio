import { db } from "@/lib/crm/db";
import { getUser, can } from "@/lib/crm/auth";
import { KB_SECTIONS } from "@/lib/crm/knowledge";
import { deleteKnowledge, saveKnowledge } from "../../actions";
import { ActionButton, ActionForm } from "@/components/crm/forms";
import { Badge, Card, Empty, PageHeader, input, label } from "@/components/crm/ui";

const KINDS = [
  ["FACT", "Fact"],
  ["APPROVED_CLAIM", "Approved claim (may be stated as first-hand)"],
  ["OPINION", "Opinion / perspective"],
  ["WRITING_STYLE", "Writing style rule"],
  ["RESTRICTED", "Restricted — never publish"],
  ["REFERENCE", "Reference material"],
] as const;

export default async function Knowledge({ searchParams }: { searchParams: Promise<{ section?: string; edit?: string }> }) {
  const sp = await searchParams;
  const section = KB_SECTIONS.find((s) => s.id === sp.section)?.id ?? "profile";
  const user = (await getUser())!;
  const editor = can(user, "EDITOR");
  const [entries, counts] = await Promise.all([
    db.knowledgeEntry.findMany({ where: { section }, orderBy: { updatedAt: "desc" } }),
    db.knowledgeEntry.groupBy({ by: ["section"], _count: true }),
  ]);
  const editing = sp.edit ? entries.find((e) => e.id === sp.edit) : undefined;
  const sectionLabel = KB_SECTIONS.find((s) => s.id === section)!.label;

  return (
    <>
      <PageHeader title="Knowledge Base" subtitle="What the writer may say about you. Only VERIFIED entries and Approved Claims can be stated as first-hand experience." />
      <div className="grid gap-6 lg:grid-cols-4">
        <nav className="space-y-0.5">
          {KB_SECTIONS.map((s) => (
            <a key={s.id} href={`/crm/knowledge?section=${s.id}`} className={`flex justify-between rounded-lg px-3 py-2 text-sm ${s.id === section ? "bg-violet-100/70 font-medium text-violet-800" : "text-slate-600 hover:bg-violet-50"}`}>
              {s.label}
              <span className="text-xs text-slate-400">{counts.find((c) => c.section === s.id)?._count ?? 0}</span>
            </a>
          ))}
        </nav>
        <div className="space-y-6 lg:col-span-3">
          {editor && (
            <Card title={editing ? `Edit: ${editing.title}` : `Add to ${sectionLabel}`}>
              <ActionForm action={saveKnowledge} submit={editing ? "Save entry" : "Add entry"} resetOnSuccess={!editing}>
                <input type="hidden" name="section" value={section} />
                {editing && <input type="hidden" name="id" value={editing.id} />}
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className={label}>Title</label>
                    <input name="title" defaultValue={editing?.title} className={input} required />
                  </div>
                  <div>
                    <label className={label}>Type</label>
                    <select name="kind" defaultValue={editing?.kind ?? (section === "restricted" ? "RESTRICTED" : section === "writing_style" ? "WRITING_STYLE" : section === "approved_claims" ? "APPROVED_CLAIM" : section === "opinions" ? "OPINION" : "FACT")} className={input}>
                      {KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className={label}>Content {section === "restricted" && "— add lines like “term: Client X” for words that must never appear"}</label>
                  <textarea name="body" defaultValue={editing?.body} rows={6} className={input} />
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className={label}>Tags (comma separated)</label>
                    <input name="tags" defaultValue={(editing?.tags as string[] | undefined)?.join(", ")} className={input} />
                  </div>
                  <div>
                    <label className={label}>Or upload .txt / .md</label>
                    <input name="file" type="file" accept=".txt,.md,.markdown,.csv,.json" className="text-sm" />
                  </div>
                  <label className="flex items-center gap-2 text-sm text-slate-700 sm:mt-6">
                    <input type="checkbox" name="verified" defaultChecked={editing?.verified} /> Verified fact
                  </label>
                </div>
              </ActionForm>
            </Card>
          )}
          {entries.length === 0 ? (
            <Empty title={`No entries in ${sectionLabel}`}>Add real facts only. The agents never invent achievements, clients or statistics.</Empty>
          ) : (
            entries.map((e) => (
              <Card key={e.id}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-medium text-slate-900">{e.title}</div>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <Badge status={e.kind === "RESTRICTED" ? "FAILED" : e.kind === "APPROVED_CLAIM" ? "CONNECTED" : "DRAFT"}>{e.kind.replace("_", " ").toLowerCase()}</Badge>
                      {e.verified && <Badge status="CONNECTED">verified</Badge>}
                      {e.sourceFile && <Badge status="DRAFT">{e.sourceFile}</Badge>}
                    </div>
                  </div>
                  {editor && (
                    <div className="flex gap-1">
                      <a href={`/crm/knowledge?section=${section}&edit=${e.id}`} className="rounded-md px-2 py-1 text-sm text-violet-700 hover:bg-violet-50">Edit</a>
                      <ActionButton variant="ghost" confirm="Delete this entry?" run={deleteKnowledge.bind(null, e.id)}>Delete</ActionButton>
                    </div>
                  )}
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">{e.body}</p>
              </Card>
            ))
          )}
        </div>
      </div>
    </>
  );
}

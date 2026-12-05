import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/crm/db";
import { getUser, can } from "@/lib/crm/auth";
import { articlePerformance } from "@/lib/crm/metrics";
import type { Finding } from "@/lib/crm/seo";
import type { GateCheck } from "@/lib/crm/agents/article";
import { saveArticle } from "../../../actions";
import { ActionForm } from "@/components/crm/forms";
import { Badge, Card, PageHeader, Score, fmtDate, input, label } from "@/components/crm/ui";
import ArticleActions from "./ArticleActions";

export default async function ArticleEditor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = await db.article.findUnique({
    where: { id },
    include: { website: true, sources: true, revisions: { orderBy: { createdAt: "desc" }, take: 10 }, topic: true },
  });
  if (!a) notFound();
  const user = (await getUser())!;
  const editor = can(user, "EDITOR");
  const gate = (a.gateReport ?? {}) as { seo?: Finding[]; checks?: GateCheck[]; review?: { issues: string[]; unsupportedClaims: string[]; genericPassages: string[] }; decision?: string; passed?: boolean };
  const perf = a.publishedUrl ? (await articlePerformance([a.publishedUrl.replace(/\/$/, "")])).get(a.publishedUrl.replace(/\/$/, "")) : undefined;
  const leads = await db.lead.count({ where: { articleId: a.id } });

  return (
    <>
      <PageHeader
        title={a.title}
        subtitle={`${a.website.domain} · ${a.category ?? "uncategorised"} · ${a.wordCount} words`}
        actions={<Badge status={a.status} />}
      />
      {editor && <ArticleActions id={a.id} status={a.status} />}
      {a.lastError && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">Last error: {a.lastError}</div>}
      {a.publishedUrl && (
        <div className="mb-4 text-sm">
          Live at <a href={a.publishedUrl} target="_blank" rel="noreferrer" className="text-violet-700 underline">{a.publishedUrl}</a> · published {fmtDate(a.publishedAt)}
          {" · "}
          {perf ? `${perf.clicks} clicks, ${perf.impressions.toLocaleString()} impressions (28d)` : "no Search Console data yet"} · {leads} lead{leads === 1 ? "" : "s"}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <fieldset disabled={!editor}>
              <ActionForm action={saveArticle} submit="Save changes">
                <input type="hidden" name="id" value={a.id} />
                <div>
                  <label className={label}>Title (H1)</label>
                  <input name="title" defaultValue={a.title} className={input} required />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={label}>SEO title</label>
                    <input name="seoTitle" defaultValue={a.seoTitle ?? ""} className={input} />
                  </div>
                  <div>
                    <label className={label}>Slug {a.status === "PUBLISHED" && "(locked — published)"}</label>
                    <input name="slug" defaultValue={a.slug} className={input} readOnly={a.status === "PUBLISHED"} />
                  </div>
                  <div>
                    <label className={label}>Target keyword</label>
                    <input name="targetKeyword" defaultValue={a.targetKeyword ?? ""} className={input} />
                  </div>
                  <div>
                    <label className={label}>Category</label>
                    <input name="category" defaultValue={a.category ?? ""} className={input} />
                  </div>
                </div>
                <div>
                  <label className={label}>Meta description</label>
                  <textarea name="metaDescription" defaultValue={a.metaDescription ?? ""} rows={2} className={input} />
                </div>
                <div>
                  <label className={label}>Excerpt</label>
                  <textarea name="excerpt" defaultValue={a.excerpt ?? ""} rows={2} className={input} />
                </div>
                <div>
                  <label className={label}>Body — “## Heading” starts a section, “- ” for bullets, [text](url) for links</label>
                  <textarea name="content" defaultValue={a.content ?? ""} rows={28} className={`${input} font-mono text-[13px] leading-relaxed`} />
                </div>
                <div>
                  <label className={label}>FAQs (JSON)</label>
                  <textarea name="faqs" defaultValue={JSON.stringify(a.faqs ?? [], null, 2)} rows={8} className={`${input} font-mono text-xs`} />
                </div>
              </ActionForm>
            </fieldset>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Scores">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><div className="text-xs text-slate-500">SEO</div><div className="text-2xl"><Score value={a.seoScore} /></div></div>
              <div><div className="text-xs text-slate-500">Quality</div><div className="text-2xl"><Score value={a.qualityScore} /></div></div>
            </div>
            {gate.decision && <div className="mt-3 text-xs text-slate-600">Gate decision: <span className="font-medium">{gate.decision}</span></div>}
          </Card>

          {gate.checks && (
            <Card title="Quality & safety gate">
              <ul className="space-y-1.5 text-sm">
                {gate.checks.map((c) => (
                  <li key={c.check} className="flex gap-2">
                    <span className={c.ok ? "text-emerald-600" : "text-rose-600"}>{c.ok ? "✓" : "✕"}</span>
                    <span><span className="text-slate-800">{c.check}</span> <span className="text-xs text-slate-500">— {c.detail}</span></span>
                  </li>
                ))}
              </ul>
              {gate.review && [...gate.review.issues, ...gate.review.unsupportedClaims].length > 0 && (
                <div className="mt-3 border-t border-violet-50 pt-3">
                  <div className="mb-1 text-xs font-medium text-slate-500">Reviewer notes</div>
                  <ul className="list-disc space-y-1 pl-4 text-xs text-slate-700">
                    {[...gate.review.unsupportedClaims.map((c) => `Unsupported: ${c}`), ...gate.review.issues].map((t, i) => <li key={i}>{t}</li>)}
                  </ul>
                </div>
              )}
            </Card>
          )}

          <Card title="SEO checklist">
            {gate.seo ? (
              <ul className="space-y-1.5 text-sm">
                {gate.seo.map((f) => (
                  <li key={f.check} className="flex gap-2">
                    <span className={f.ok ? "text-emerald-600" : "text-amber-600"}>{f.ok ? "✓" : "!"}</span>
                    <span><span className="text-slate-800">{f.check}</span> <span className="text-xs text-slate-500">— {f.detail}</span></span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="text-sm text-slate-400">Runs after the draft is written.</div>
            )}
          </Card>

          <Card title={`Research sources (${a.sources.length})`}>
            <ul className="max-h-64 space-y-2 overflow-y-auto text-xs">
              {a.sources.map((s) => (
                <li key={s.id}>
                  <a href={s.url} target="_blank" rel="noreferrer" className="text-violet-700 hover:underline">{s.title || s.url}</a>
                  {s.excerpt && <div className="line-clamp-2 text-slate-500">{s.excerpt}</div>}
                </li>
              ))}
              {a.sources.length === 0 && <li className="text-slate-400">None recorded.</li>}
            </ul>
          </Card>

          {a.internalLinks && (a.internalLinks as unknown[]).length > 0 && (
            <Card title="Internal links">
              <ul className="space-y-1 text-xs">
                {(a.internalLinks as { anchor: string; url: string }[]).map((l) => <li key={l.url}><a href={l.url} className="text-violet-700">{l.anchor}</a></li>)}
              </ul>
            </Card>
          )}

          <Card title="Structured data">
            <details>
              <summary className="cursor-pointer text-xs text-violet-700">View JSON-LD</summary>
              <pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-slate-50 p-2 text-[11px]">{JSON.stringify(a.schemaJson, null, 2)}</pre>
            </details>
          </Card>

          <Card title="Revisions">
            <ul className="space-y-1 text-xs text-slate-600">
              {a.revisions.map((r) => <li key={r.id}>{fmtDate(r.createdAt)} — {r.note} {r.createdBy && `(${r.createdBy.length > 12 ? "user" : r.createdBy})`}</li>)}
            </ul>
          </Card>
          {a.topic && (
            <Card title="Topic">
              <div className="text-sm text-slate-700">{a.topic.rationale}</div>
              <Link href="/crm/topics" className="mt-2 inline-block text-xs text-violet-700">Topic Intelligence →</Link>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

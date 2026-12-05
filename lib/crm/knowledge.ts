import type { KnowledgeEntry } from "@prisma/client";
import { db } from "./db";

export const KB_SECTIONS = [
  { id: "profile", label: "Professional Profile" },
  { id: "skills", label: "Skills & Expertise" },
  { id: "projects", label: "Projects" },
  { id: "products", label: "Products" },
  { id: "case_studies", label: "Case Studies" },
  { id: "technologies", label: "Technologies" },
  { id: "industry", label: "Industry Knowledge" },
  { id: "writing_style", label: "Writing Style" },
  { id: "opinions", label: "Opinions & Perspectives" },
  { id: "approved_claims", label: "Approved Claims" },
  { id: "restricted", label: "Restricted Information" },
  { id: "references", label: "Reference Materials" },
] as const;

const STOP = new Set(
  "a an and are as at be by for from has have how in is it its of on or that the this to was what when where which who why will with your you".split(" "),
);

function tokens(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((t) => t.length > 2 && !STOP.has(t));
}

/** Lexical relevance (tf-idf-lite). Small KBs don't need a vector index. */
function score(queryTokens: string[], entry: KnowledgeEntry, df: Map<string, number>, n: number) {
  const words = tokens(`${entry.title} ${entry.title} ${entry.body} ${(entry.tags as string[]).join(" ")}`);
  const tf = new Map<string, number>();
  for (const w of words) tf.set(w, (tf.get(w) ?? 0) + 1);
  let s = 0;
  for (const q of queryTokens) {
    const f = tf.get(q);
    if (f) s += (1 + Math.log(f)) * Math.log(1 + n / (df.get(q) ?? 1));
  }
  return s / Math.sqrt(words.length + 10);
}

export interface KnowledgeContext {
  governance: KnowledgeEntry[]; // profile, style, approved claims, restricted — always included
  relevant: KnowledgeEntry[];
  restrictedTerms: string[];
}

export async function retrieveKnowledge(query: string, limit = 12): Promise<KnowledgeContext> {
  const all = await db.knowledgeEntry.findMany();
  const alwaysSections = new Set(["profile", "writing_style", "approved_claims", "restricted"]);
  const governance = all.filter((e) => alwaysSections.has(e.section) || e.kind === "RESTRICTED" || e.kind === "WRITING_STYLE");
  const rest = all.filter((e) => !governance.includes(e));

  const df = new Map<string, number>();
  for (const e of rest) for (const t of new Set(tokens(`${e.title} ${e.body}`))) df.set(t, (df.get(t) ?? 0) + 1);
  const q = tokens(query);
  const relevant = rest
    .map((e) => ({ e, s: score(q, e, df, rest.length) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((x) => x.e);

  // Restricted entries may list literal terms (one per line, prefixed "term:") that must never appear.
  const restrictedTerms = governance
    .filter((e) => e.kind === "RESTRICTED" || e.section === "restricted")
    .flatMap((e) => e.body.split("\n").filter((l) => l.trim().toLowerCase().startsWith("term:")).map((l) => l.split(":").slice(1).join(":").trim()))
    .filter(Boolean);

  return { governance, relevant, restrictedTerms };
}

export function formatKnowledge(ctx: KnowledgeContext): string {
  const fmt = (e: KnowledgeEntry) =>
    `[KB:${e.id}] (${e.section}; ${e.kind}${e.verified ? "; VERIFIED" : "; unverified"}) ${e.title}\n${e.body}`;
  return [
    "## Governance (always applies)",
    ...ctx.governance.map(fmt),
    "## Relevant knowledge",
    ...(ctx.relevant.length ? ctx.relevant.map(fmt) : ["(no matching entries)"]),
  ].join("\n\n");
}

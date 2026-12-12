# AI Visibility Engine — Implementation Plan

Status (2026-12-05): **Phases 1–4 built, plus parts of 6 (refresh opportunities, lead attribution). Phase 5 (social distribution) not built.** The command centre runs at `/crm` inside this repo, on MySQL. See "Setup & operations" at the end.

## 1. What exists today (inspection findings)

| Area | `my-portfolio` (this repo) | `ai-prospect-tool` (RUNVAX) |
|---|---|---|
| Framework | Next.js 16, React 19, Tailwind 3 | Next.js 14, React 18, Tailwind |
| Rendering | `output: "export"`: fully static, **no server** | Server (Vercel), 14 cron routes |
| Database | none | Prisma + **MySQL**, 83 models |
| Auth / roles | none | NextAuth + WebAuthn + admin session |
| AI | none at runtime | `@anthropic-ai/sdk`, `openai` |
| Blog | Typed TS files `content/blog/posts/<slug>.ts` + `manifest.ts` + static `sitemap.xml` (22 posts, 300-topic backlog) | MDX blog + a customer-facing "visibility agent" (`/api/site-agent/[key]/posts`, `feed.xml`, `lib/github.ts`) |
| Leads | Contact form → web3forms (no data comes back) | CRM models |

Consequences:
- The command centre, job queue, database and workers **cannot live inside the static portfolio** unless it gives up static export and changes hosting.
- Publishing to azeezagbona.com works best by **committing a post file to GitHub** in the existing `BlogPost` format. The host rebuilds and the portfolio needs no runtime changes.
- Organic lead tracking needs a small change to `components/Contact.tsx`: also POST the enquiry (plus landing page and UTM/referrer) to the engine's lead endpoint.

## 2. Recommended architecture

A **separate app**, `visibility-engine`, that follows RUNVAX conventions (Next.js App Router, TypeScript, Prisma, NextAuth, Anthropic SDK) so the code feels familiar.

```
visibility-engine/
  app/(dashboard)/…        Command Centre UI (light theme, lavender/violet)
  app/api/…                REST for the UI, lead intake, webhooks, OAuth callbacks
  worker/                  long-running process: queue consumer + scheduler
  lib/agents/              14 specialised agents + orchestrator
  lib/integrations/        one adapter per provider (common interface)
  lib/publishing/          GitHub-commit (Next.js sites), WordPress REST, custom API
  lib/knowledge/           KB CRUD, chunking, embeddings, retrieval
  prisma/schema.prisma
```

- **Database:** Postgres + pgvector (embeddings for KB retrieval and duplicate-intent detection). RUNVAX uses MySQL, so the alternative is MySQL with embeddings stored as JSON and similarity computed in app code. That works at KB scale.
- **Queue:** pg-boss (the queue lives in Postgres, no Redis needed). It gives retries with backoff, singleton keys (idempotency), cron schedules and dead-letter handling.
- **Worker:** a persistent Node process (Railway / Fly / VPS). Vercel functions time out too soon for research → write → validate pipelines.
- **Secrets:** credentials are encrypted at rest (AES-256-GCM, key in env) and only ever decrypted in the worker or server routes. They never reach the client.
- **Roles:** `owner`, `editor` (approve/edit content), `viewer`.

## 3. Data model (core tables)

`User`, `Website` (domain, category, audience, countries, keywords, categories, voice, author, autonomyMode, cadence, publishTarget, status), `Integration` (provider, websiteId?, encrypted creds, status, lastSyncAt, lastError), `KnowledgeEntry` (section, title, body, kind: fact/opinion/claim/restricted, verified), `KnowledgeChunk` (embedding), `Topic` (scores, intent, format, status), `Keyword`, `KeywordRanking` (date, country, position, provider), `Article` (websiteId, cluster, status, scores, body, schema, idempotencyKey, publishedUrl), `ArticleRevision`, `ResearchSource` (url, excerpt, verified), `PublishJob`, `DistributionItem` (platform, variant, status, externalId), `AgentRun` (agent, input, output, status, tokens, cost, error), `AgentLog`, `AuditIssue`, `Backlink`, `AnalyticsDaily` (website, page, source, country, clicks, impressions, position, sessions), `Lead` (website, landingPage, source, utm, articleId?), `Schedule`, `Setting`, `AuditLog`.

Rules built into the model:
- A metric that has no connected source is stored as `null` and shown as **"Not connected"**, never as `0`.
- `Article.idempotencyKey = hash(websiteId + slug)`, with a unique index, so the same article can't be published twice.

## 4. Agents

The orchestrator (Chief Visibility Strategist) runs on schedule. It reads goals, cadence and current state, then enqueues typed tasks. Each agent is a module with declared `inputs`, `outputs`, `tools`, `limits` (tokens per run, runs per day) and writes an `AgentRun` + `AgentLog` rows.

The article pipeline (one job chain per slot) runs Trend/Keyword → Strategist → Research → Writer → SEO → GEO → Internal Linking → **Quality Gate** → Publish → Distribute → Analytics watch.

The **Quality Gate** checks:
- Every factual claim maps to a research source or a verified KB entry.
- No first-person achievement appears unless it's in Approved Claims.
- Nothing from Restricted Information appears.
- The article doesn't cannibalise intent (embedding similarity against existing articles on the same site).
- Readability, length fit and structure.
- Whether the topic is legal, medical or financial (YMYL).

Failing any check → **Pending Approval** with reasons, never auto-published.

**Autonomy per website:** MANUAL / SEMI (auto-publish only whitelisted categories) / FULL (auto-publish anything that passes the gate).

## 5. Integrations and the credentials each needs

| Integration | Needs from you |
|---|---|
| LLM (OpenAI) | OpenAI API key |
| Embeddings | Voyage or OpenAI key |
| Image generation | Provider key (e.g. OpenAI Images / Replicate) |
| Google Search Console + GA4 | Google Cloud OAuth client (or service account added to each property) |
| Bing Webmaster | API key |
| SERP / keyword / backlink data | DataForSEO login, or Ahrefs/Semrush API (paid) |
| Crawling | built in (fetch + HTML parse); PageSpeed Insights API key (free) |
| GitHub publishing (Next.js sites) | Fine-grained token with contents:write on each site repo |
| WordPress | Site URL + application password |
| LinkedIn | LinkedIn app with Share on LinkedIn / Community Management approval |
| Facebook Pages | Meta app + Page access token (`pages_manage_posts`) |
| X | X API paid tier (posting) |
| Newsletter | Beehiiv / ConvertKit / Mailchimp key |
| Medium | Integration tokens are no longer issued for new users; supported as a **manual export** (copy-ready + canonical link) |

## 6. Phases (each ends with something working end to end)

1. **Foundation:** scaffold, auth/roles, schema + migrations, Website CRUD, Knowledge Base (entries, uploads, embeddings), Integration manager (encrypted creds, test connection), worker + pg-boss, AgentRun logging, Agent Control (start/pause/resume/stop, run now).
2. **Intelligence:** Search/SERP + keyword adapters, Trend/Keyword agents, topic scoring, Topic Intelligence UI, Research agent with source capture, Writer, Content Strategist + calendar.
3. **Publishing:** SEO/GEO/linking agents, Quality Gate, article editor + SEO sidebar, GitHub-commit publisher (azeezagbona.com first, using the existing `BlogPost` format), WordPress + custom-API publishers, the six-slot scheduler, approval queue.
4. **Command Centre:** GSC/GA4/Bing ingestion, dashboard KPIs and charts, per-site dashboards, SEO Audit Centre (crawler + fix proposals with approval), keyword tracker.
5. **Distribution:** platform variants, LinkedIn/Meta/X/newsletter adapters with rate limits, Distribution Centre.
6. **Optimisation:** refresh agent (high-impressions / low-CTR, decay), internal link suggestions on old posts, lead intake + attribution (portfolio Contact form change), 30/60/90-day reports, exports.

## 7. Honest scope notes

- This is a multi-week build. Each phase is shippable on its own; Phase 1–3 alone gets you automated, gated publishing to azeezagbona.com.
- Six articles a day across five sites needs real SERP/keyword data to avoid thin content. Without a data provider, topic scores fall back to LLM estimates and are labelled as estimates.
- No rankings, AI citations or traffic numbers are promised; reports measure against the baseline captured when each integration connects.
- Production domains (harzotech.com, runvax.com, restovax.com, dentalaihub.com) and their publishing method must be verified before publishing is enabled for each.


---

## Setup & operations (as built)

1. **Database:** fill `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_NAME`, `DB_PASSWORD` in `.env` (git-ignored; the app URL-encodes them). Allow remote MySQL access from your machine and from the production host. Then:
   `npm run db:migrate` (applies `prisma/migrations`).
2. **First owner account:** `npm run crm:create-user -- you@example.com "Your Name" OWNER` (asks for the password; minimum 12 characters).
3. **Secrets (production env too):** `CRM_ENCRYPTION_KEY`, `CRM_SESSION_SECRET`, `CRON_SECRET` (already generated in `.env`; generate fresh ones for production) and the five `DB_*` vars.
4. **Sign in** at `/crm/login` → **Integrations**: add the OpenAI key (required). Optional: a Google service account (Search Console + GA4), Bing, PageSpeed, DataForSEO.
5. **Websites:** add each site, then use **Verify domain**. For azeezagbona.com: publishing target `GitHub → Next.js`, repo `agbona24/my-portfolio`, branch `main`, plus a GitHub fine-grained token under Integrations (Contents read/write on that repo only).
6. **Knowledge base:** add a profile, verified facts, approved claims, writing style and restricted terms. The writer may only state first-hand experience that's backed by verified or approved entries.
7. **Scheduling:** `vercel.json` calls `/api/crm/cron/tick` every 5 minutes. Vercel Pro is needed for sub-daily crons; on the free plan, use an external scheduler (e.g. cron-job.org) hitting `GET /api/crm/cron/tick` with header `Authorization: Bearer $CRON_SECRET`. Alternatively run `npm run crm:worker` on any always-on machine.
8. **Start:** set the website to Active with N articles/day, choose an operating mode, then press **Start agent** in Agent Control.

### How a daily article flows
Strategist tick → `pipeline.slot` (picks the best approved topic, or the best suggestion scoring ≥ 60 outside Manual mode) → `article.research` (OpenAI web search; sources stored) → `article.write` (structured draft with a claims map) → `article.optimize` (SEO score, internal links, JSON-LD) → `article.gate` (deterministic checks + AI editor review) → **auto-publish** only if every check passes, the site is Active, the domain is verified, a publishing target is set, and the mode allows it. Otherwise → Pending approval. Publishing to GitHub writes the post, manifest and sitemap in **one commit**; the host rebuilds on push.

### Known limits / next
- Phase 5 (LinkedIn/Meta/X/newsletter adapters) is not built; their credentials can be saved but not used.
- Referring domains/backlinks need a provider (Ahrefs/DataForSEO backlinks): shown as "Not connected".
- Per-country rank tracking beyond Search Console needs DataForSEO SERP.
- Knowledge retrieval is lexical (fine for hundreds of entries); add embeddings if the KB grows large.
- `/api/crm/leads` has rate limits (5/hour per IP, in memory; 3/hour per email; 60/hour overall), duplicate suppression, a size limit and a honeypot. No captcha; add one if spam still gets through.

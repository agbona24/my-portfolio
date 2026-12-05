import type { Website } from "@prisma/client";
import { saveWebsite } from "../../actions";
import { ActionForm } from "@/components/crm/forms";
import { input, label } from "@/components/crm/ui";

const join = (v: unknown) => (Array.isArray(v) ? (v as string[]).join("\n") : "");

export default function WebsiteForm({ w }: { w?: Website }) {
  const pc = (w?.publishConfig ?? {}) as Record<string, string>;
  const F = ({ name, l, def, ph, area }: { name: string; l: string; def?: string | null; ph?: string; area?: number }) => (
    <div>
      <label className={label} htmlFor={name}>{l}</label>
      {area ? (
        <textarea id={name} name={name} defaultValue={def ?? ""} placeholder={ph} rows={area} className={input} />
      ) : (
        <input id={name} name={name} defaultValue={def ?? ""} placeholder={ph} className={input} />
      )}
    </div>
  );
  return (
    <ActionForm action={saveWebsite} submit={w ? "Save website" : "Create website"}>
      {w && <input type="hidden" name="id" value={w.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <F name="name" l="Website name" def={w?.name} />
        <F name="domain" l="Domain" def={w?.domain} ph="azeezagbona.com" />
        <F name="category" l="Category" def={w?.category} ph="Personal brand & professional authority" />
        <F name="authorName" l="Author name" def={w?.authorName} />
      </div>
      <F name="audience" l="Target audience" def={w?.audience} area={2} />
      <div className="grid gap-4 sm:grid-cols-2">
        <F name="targetCountries" l="Target countries (one per line)" def={join(w?.targetCountries)} area={3} ph={"Nigeria\nGhana\nUnited Kingdom\nUnited States"} />
        <F name="contentCategories" l="Content categories (one per line)" def={join(w?.contentCategories)} area={3} ph={"AI Agents\nSaaS Development\nSEO & GEO"} />
        <F name="primaryKeywords" l="Primary keywords" def={join(w?.primaryKeywords)} area={3} />
        <F name="secondaryKeywords" l="Secondary keywords" def={join(w?.secondaryKeywords)} area={3} />
      </div>
      <F name="brandVoice" l="Brand voice" def={w?.brandVoice} area={3} ph="Direct, practical, experienced builder; explains trade-offs; no hype." />
      <F name="authorBio" l="Author identity / bio (used in schema and E-E-A-T)" def={w?.authorBio} area={2} />
      <div className="grid gap-4 sm:grid-cols-2">
        <F name="ctaLabel" l="Call to action" def={w?.ctaLabel} ph="Contact me for partnerships and technology projects" />
        <F name="ctaUrl" l="CTA URL" def={w?.ctaUrl} ph="https://azeezagbona.com/#contact" />
      </div>

      <div className="rounded-xl border border-violet-100 bg-violet-50/30 p-4">
        <div className="mb-3 text-sm font-medium text-slate-800">Automation</div>
        <div className="grid gap-4 sm:grid-cols-4">
          <div>
            <label className={label}>Status</label>
            <select name="status" defaultValue={w?.status ?? "DRAFT"} className={input}>
              <option value="DRAFT">Draft</option><option value="ACTIVE">Active</option><option value="PAUSED">Paused</option>
            </select>
          </div>
          <div>
            <label className={label}>Operating mode</label>
            <select name="autonomyMode" defaultValue={w?.autonomyMode ?? "MANUAL"} className={input}>
              <option value="MANUAL">Manual — approve everything</option>
              <option value="SEMI_AUTONOMOUS">Semi — auto-publish chosen categories</option>
              <option value="FULL_AUTONOMOUS">Full — auto-publish if all checks pass</option>
            </select>
          </div>
          <div>
            <label className={label}>Articles per day (uses the first N schedule slots)</label>
            <input type="number" min={0} max={6} name="articlesPerDay" defaultValue={w?.articlesPerDay ?? 0} className={input} />
          </div>
          <F name="autoPublishCategories" l="Semi mode: auto-publish categories" def={join(w?.autoPublishCategories)} area={2} />
        </div>
      </div>

      <div className="rounded-xl border border-violet-100 bg-violet-50/30 p-4">
        <div className="mb-3 text-sm font-medium text-slate-800">Publishing & analytics</div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className={label}>Publishing target</label>
            <select name="publishTarget" defaultValue={w?.publishTarget ?? "NONE"} className={input}>
              <option value="NONE">None (drafts only)</option>
              <option value="GITHUB_NEXTJS">GitHub → Next.js site</option>
              <option value="WORDPRESS">WordPress</option>
              <option value="CUSTOM_API">Custom API</option>
            </select>
          </div>
          <F name="gscProperty" l="Search Console property" def={w?.gscProperty} ph="sc-domain:azeezagbona.com" />
          <F name="ga4PropertyId" l="GA4 property ID" def={w?.ga4PropertyId} ph="123456789" />
          <F name="pc_repo" l="GitHub repo (owner/name)" def={pc.repo} ph="agbona24/my-portfolio" />
          <F name="pc_branch" l="Branch" def={pc.branch} ph="main" />
          <F name="pc_blogBaseUrl" l="Blog base URL" def={pc.blogBaseUrl} ph="https://azeezagbona.com/blog" />
          <F name="pc_postsDir" l="Posts folder" def={pc.postsDir} ph="content/blog/posts" />
          <F name="pc_manifestPath" l="Manifest file" def={pc.manifestPath} ph="content/blog/manifest.ts" />
          <F name="pc_sitemapPath" l="Sitemap file" def={pc.sitemapPath} ph="public/sitemap.xml" />
          <F name="pc_baseUrl" l="WordPress site URL" def={pc.baseUrl} ph="https://example.com" />
          <F name="pc_categoryId" l="WordPress category ID" def={pc.categoryId} />
          <F name="pc_endpoint" l="Custom API endpoint" def={pc.endpoint} ph="https://example.com/api/publish" />
        </div>
        <p className="mt-3 text-xs text-slate-500">Credentials (GitHub token, WordPress password, API token) are added under Integrations and stored encrypted.</p>
      </div>
    </ActionForm>
  );
}

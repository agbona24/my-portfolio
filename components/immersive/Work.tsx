"use client";

import { useMemo, useRef, useState } from "react";
import { siteConfig } from "@/config/site";
import { depthScroll, gsap, MQ, rackFocus, useGSAP } from "./gsap";
import { allProjects, featured, hasLiveUrl, optimizedImage, projectCategories, projectTestimonial, type CatalogProject, type ProjectCategory } from "./data";
import CaseStudy, { type CaseStudyItem } from "./CaseStudy";
import { ArrowIcon } from "./Icons";

const productImage: Record<string, string | undefined> = { CliqPOS: optimizedImage("/project/cliqpos.png", "sm") };

function ProductsRail() {
  return (
    <div id="products" className="scroll-mt-24">
      <div className="flex items-end justify-between gap-6">
        <h3 className="im-eyebrow">Products I&apos;ve built and run</h3>
      </div>
      <ul className="products-rail im-scrollbar-none -mx-5 mt-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
        {siteConfig.products.map((p, i) => {
          const img = productImage[p.name];
          return (
            <li key={p.name} className="product-card w-[78%] shrink-0 snap-start sm:w-auto">
              <a
                href={p.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-ink-850 p-5 hover:border-white/25"
              >
                <div className="relative mb-5 aspect-[16/9] overflow-hidden rounded-xl bg-ink-800">
                  {img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={img}
                      alt={`${p.name} website`}
                      loading="lazy"
                      className="h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
                    />
                  ) : (
                    <div
                      className="grid h-full w-full place-items-center"
                      style={{
                        background: [
                          "radial-gradient(circle at 30% 20%, rgba(124,58,237,.55), transparent 60%), #0e1329",
                          "radial-gradient(circle at 70% 30%, rgba(56,189,248,.45), transparent 60%), #0e1329",
                          "radial-gradient(circle at 40% 70%, rgba(167,139,250,.5), transparent 60%), #0e1329",
                        ][i % 3],
                      }}
                      aria-hidden="true"
                    >
                      <span className="font-display text-2xl font-semibold tracking-tight text-white/90">{p.name}</span>
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="font-display text-lg font-semibold tracking-tight text-white">{p.name}</span>
                  <ArrowIcon direction="up-right" className="h-4 w-4 text-slate-500 transition-colors group-hover:text-white" />
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{p.description}</p>
                <span className="mt-4 font-mono text-[11px] text-slate-500">{p.url.replace(/^https?:\/\//, "")}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function AllProjects({ onOpen }: { onOpen: (item: CaseStudyItem) => void }) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<ProjectCategory | "All">("All");
  const [query, setQuery] = useState("");

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const p of allProjects) c[p.group] = (c[p.group] ?? 0) + 1;
    return c;
  }, []);

  const shown = allProjects.filter((p) => {
    if (filter !== "All" && p.group !== filter) return false;
    const q = query.trim().toLowerCase();
    return !q || p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q) || p.tags.some((t) => t.toLowerCase().includes(q));
  });

  return (
    <div className="rounded-3xl border border-white/10 bg-ink-900/70">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="all-projects"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full flex-wrap items-center justify-between gap-4 px-6 py-5 text-left sm:px-8"
      >
        <span>
          <span className="block font-display text-lg font-semibold text-white">All {allProjects.length} projects</span>
          <span className="block text-sm text-slate-400">
            Browse every build across {projectCategories.length} categories, from SaaS platforms to AI agents.
          </span>
        </span>
        <span className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-sm text-white">
          {open ? "Hide projects" : "Explore all projects"}
          <svg
            viewBox="0 0 24 24"
            className={`h-4 w-4 transition-transform duration-300 ${open ? "rotate-180" : ""}`}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </span>
      </button>

      <div className={`grid transition-[grid-template-rows] duration-500 ease-out ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <div id="all-projects" className="overflow-hidden" inert={!open}>
          <div className="border-t border-white/10 px-6 pb-8 pt-6 sm:px-8">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div role="group" aria-label="Filter by category" className="im-scrollbar-none -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                {(["All", ...projectCategories] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={filter === c}
                    onClick={() => setFilter(c)}
                    className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs ${
                      filter === c ? "border-white bg-white text-ink-950" : "border-white/10 text-slate-300 hover:border-white/30"
                    }`}
                  >
                    {c}
                    <span className={`ml-1.5 font-mono ${filter === c ? "text-ink-700" : "text-slate-500"}`}>
                      {c === "All" ? allProjects.length : (counts[c] ?? 0)}
                    </span>
                  </button>
                ))}
              </div>
              <label className="relative block lg:w-72">
                <span className="sr-only">Search projects</span>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by name or technology"
                  className="w-full rounded-full border border-white/10 bg-ink-950 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-volt-soft focus:outline-none"
                />
              </label>
            </div>

            <p className="mt-4 text-xs text-slate-500" aria-live="polite">
              Showing {shown.length} of {allProjects.length}
            </p>

            <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((p) => (
                <CatalogCard key={p.title} p={p} onOpen={onOpen} />
              ))}
            </ul>
            {shown.length === 0 && <p className="py-10 text-center text-sm text-slate-400">No projects match that search.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

function CatalogCard({ p, onOpen }: { p: CatalogProject; onOpen: (item: CaseStudyItem) => void }) {
  const img = optimizedImage(p.image, "sm");
  return (
    <li className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-ink-850 hover:border-white/25">
      <button type="button" onClick={() => onOpen({ project: p, category: p.group })} className="flex flex-1 flex-col text-left">
        <div className="relative aspect-[16/9] overflow-hidden bg-ink-800">
          {img ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={img} alt="" loading="lazy" className="h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-105" />
          ) : (
            <div className="flex h-full flex-col justify-end bg-[radial-gradient(circle_at_20%_20%,rgba(124,58,237,.35),transparent_60%),radial-gradient(circle_at_80%_80%,rgba(56,189,248,.25),transparent_60%)] p-4">
              <span className="font-mono text-[11px] uppercase tracking-widest text-slate-400">{p.tags.slice(0, 2).join(" · ")}</span>
            </div>
          )}
        </div>
        <div className="flex flex-1 flex-col p-4">
          <span className="im-eyebrow !text-[10px]">{p.group}</span>
          <span className="mt-1.5 font-display text-base font-semibold text-white">{p.title}</span>
          <span className="mt-1.5 line-clamp-2 text-sm text-slate-400">{p.description}</span>
          <span className="mt-3 text-xs text-volt-soft">View details →</span>
        </div>
      </button>
      {hasLiveUrl(p.liveUrl) && (
        <a href={p.liveUrl} target="_blank" rel="noopener noreferrer" className="border-t border-white/5 px-4 py-2.5 text-xs text-slate-400 hover:text-white">
          Visit live site ↗
        </a>
      )}
    </li>
  );
}

export default function Work() {
  const root = useRef<HTMLElement>(null);
  const [caseItem, setCaseItem] = useState<CaseStudyItem | null>(null);

  useGSAP(
    () => {
      const q = gsap.utils.selector(root);
      const mm = gsap.matchMedia();

      mm.add(MQ.motion, () => {
        rackFocus(q(".work-head > *"), q(".work-head")[0]);
      });

      // Desktop: vertical scroll drives the featured projects sideways.
      mm.add(MQ.desktop, () => {
        gsap.from(q(".product-card"), {
          opacity: 0,
          y: 50,
          rotateX: -12,
          transformPerspective: 900,
          stagger: 0.08,
          duration: 1,
          ease: "expo.out",
          scrollTrigger: { trigger: q("#products")[0], start: "top 85%" },
        });
        const pin = q(".featured-pin")[0];
        const track = q(".featured-track")[0];
        const distance = () => track.scrollWidth - window.innerWidth;
        const panels = q(".featured-panel");
        const last = panels[panels.length - 1];

        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: pin,
            start: "top top",
            end: () => `+=${distance() + window.innerHeight * 0.9}`,
            pin: true,
            scrub: 1,
            invalidateOnRefresh: true,
          },
        });
        tl.to(track, { x: () => -distance(), duration: 1 });
        // Hand-off: the final project visual pushes forward into the impact scene.
        tl.to(last.querySelectorAll(".panel-copy"), { autoAlpha: 0, x: 80, duration: 0.15 }, ">").to(
          last.querySelector(".shot-frame"),
          { scale: 1.18, xPercent: 18, duration: 0.3, ease: "power1.in" },
          "<",
        );

        // Mask reveal + inner parallax as each screenshot slides in.
        panels.forEach((panel) => {
          const frame = panel.querySelector(".shot-mask");
          const img = panel.querySelector(".shot-img");
          gsap.fromTo(
            frame,
            { clipPath: "inset(12% 30% 12% 0% round 24px)" },
            {
              clipPath: "inset(0% 0% 0% 0% round 24px)",
              ease: "none",
              scrollTrigger: { trigger: panel, containerAnimation: tl, start: "left 95%", end: "left 35%", scrub: true },
            },
          );
          gsap.fromTo(
            img,
            { xPercent: -8, scale: 1.18 },
            {
              xPercent: 4,
              scale: 1.04,
              ease: "none",
              scrollTrigger: { trigger: panel, containerAnimation: tl, start: "left right", end: "right left", scrub: true },
            },
          );
          gsap.from(panel.querySelectorAll(".panel-copy > *"), {
            opacity: 0,
            x: 60,
            stagger: 0.05,
            ease: "power2.out",
            scrollTrigger: { trigger: panel, containerAnimation: tl, start: "left 70%", end: "left 30%", scrub: true },
          });
        });
      });

      mm.add(MQ.compact, () => {
        // Each featured project swings in from depth, its screenshot opening like an iris.
        q(".featured-panel").forEach((panel, i) => {
          const frame = panel.querySelector(".shot-frame")!;
          depthScroll(frame, { rotateX: 0, rotateY: i % 2 ? -42 : 42, z: -320, origin: i % 2 ? "100% 50%" : "0% 50%" });
          gsap.fromTo(
            panel.querySelector(".shot-mask"),
            { clipPath: "inset(18% 22% 18% 22% round 24px)" },
            {
              clipPath: "inset(0% 0% 0% 0% round 24px)",
              ease: "none",
              scrollTrigger: { trigger: frame, start: "top bottom", end: "top 40%", scrub: 0.6 },
            },
          );
          gsap.fromTo(
            panel.querySelector(".shot-img"),
            { yPercent: -10, scale: 1.25 },
            { yPercent: 6, scale: 1.05, ease: "none", scrollTrigger: { trigger: frame, start: "top bottom", end: "bottom top", scrub: true } },
          );
          gsap.from(panel.querySelectorAll(".panel-copy > *"), {
            opacity: 0,
            y: 40,
            rotateX: -40,
            transformPerspective: 700,
            transformOrigin: "50% 0%",
            stagger: 0.06,
            duration: 0.9,
            ease: "expo.out",
            scrollTrigger: { trigger: panel.querySelector(".panel-copy"), start: "top 85%" },
          });
        });

        // The products rail turns into a 3D cover flow while it is swiped.
        const rail = q(".products-rail")[0];
        const cards = q(".product-card");
        const flow = () => {
          if (getComputedStyle(rail).display === "grid") return;
          const mid = rail.getBoundingClientRect().left + rail.clientWidth / 2;
          cards.forEach((c) => {
            const r = c.getBoundingClientRect();
            const d = gsap.utils.clamp(-1, 1, (r.left + r.width / 2 - mid) / rail.clientWidth);
            gsap.set(c, { rotateY: d * -38, z: -Math.abs(d) * 160, transformPerspective: 900, opacity: 1 - Math.abs(d) * 0.45 });
          });
        };
        rail.addEventListener("scroll", flow, { passive: true });
        flow();
        return () => rail.removeEventListener("scroll", flow);
      });

      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section id="work" ref={root} aria-labelledby="work-title" className="relative scroll-mt-0 bg-ink-950">
      <div className="mx-auto max-w-7xl px-5 pb-16 pt-28 sm:px-8 lg:pt-36">
        <div className="work-head max-w-3xl">
          <p className="im-eyebrow">02 · The work</p>
          <h2 id="work-title" className="mt-4 font-display text-[clamp(2.4rem,6vw,5rem)] font-semibold leading-[0.98] tracking-[-0.04em] text-white">
            Products I run. <span className="im-gradient-text">Systems I&apos;ve shipped.</span>
          </h2>
          <p className="mt-6 text-lg leading-relaxed text-slate-400">
            Transforming ideas into powerful digital solutions. From SaaS platforms to enterprise systems, each project represents a unique challenge solved
            with innovation and expertise.
          </p>
        </div>

        <div className="mt-14">
          <ProductsRail />
        </div>

        <div className="mt-6">
          <AllProjects onOpen={setCaseItem} />
        </div>
      </div>

      {/* Featured projects: horizontal story on desktop, stacked on smaller screens. */}
      <div className="featured-pin relative lg:motion-safe:h-[100svh] lg:motion-safe:overflow-hidden">
        <h3 className="sr-only">Featured projects</h3>
        <ol className="featured-track flex flex-col gap-20 px-5 pb-24 sm:px-8 lg:motion-safe:h-full lg:motion-safe:w-max lg:motion-safe:flex-row lg:motion-safe:items-center lg:motion-safe:gap-[8vw] lg:motion-safe:px-[10vw] lg:motion-safe:pb-0">
          {featured.map((f, i) => {
            const img = optimizedImage(f.project.image);
            const quote = projectTestimonial[f.project.title];
            return (
              <li
                key={f.name}
                className="featured-panel mx-auto w-full max-w-7xl lg:motion-safe:mx-0 lg:motion-safe:w-[min(82vw,1240px)] lg:motion-safe:max-w-none"
              >
                <article className="grid items-center gap-8 md:grid-cols-[1.2fr_1fr] lg:grid-cols-[1.45fr_1fr] lg:gap-14">
                  <div className="shot-frame relative">
                    <div className="shot-mask relative aspect-[16/10] overflow-hidden rounded-3xl border border-white/10 bg-ink-800 shadow-[0_40px_120px_-40px_rgba(124,58,237,0.55)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img}
                        alt={`${f.name} website screenshot`}
                        loading={i === 0 ? "eager" : "lazy"}
                        className="shot-img h-full w-full object-cover object-top"
                      />
                    </div>
                    <span
                      aria-hidden="true"
                      className="absolute -left-3 -top-8 font-display text-[7rem] font-semibold leading-none tracking-tighter text-white/[0.06] lg:-left-8 lg:-top-16 lg:text-[11rem]"
                    >
                      0{i + 1}
                    </span>
                  </div>

                  <div className="panel-copy">
                    <p className="im-eyebrow">
                      {String(i + 1).padStart(2, "0")} / {String(featured.length).padStart(2, "0")} · {f.category}
                    </p>
                    <h4 className="mt-3 font-display text-4xl font-semibold tracking-tight text-white sm:text-5xl">{f.name}</h4>
                    <p className="mt-4 text-base leading-relaxed text-slate-300">{f.project.description}</p>
                    <ul className="mt-6 flex flex-wrap gap-2" aria-label="What was engineered">
                      {f.engineered.map((e) => (
                        <li key={e} className="rounded-full border border-volt-soft/25 bg-volt/10 px-3 py-1 text-xs text-sky-100">
                          {e}
                        </li>
                      ))}
                    </ul>
                    {quote && (
                      <p className="mt-6 border-l border-iris-soft/50 pl-4 text-sm italic leading-relaxed text-slate-400">
                        &ldquo;{quote.content.split(". ")[0]}.&rdquo; <span className="not-italic text-slate-500">— {quote.name}</span>
                      </p>
                    )}
                    <div className="mt-8 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => setCaseItem({ project: f.project, name: f.name, category: f.category, engineered: f.engineered })}
                        className="group inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-medium text-ink-950 hover:bg-violet-100"
                      >
                        View case study <ArrowIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                      </button>
                      {hasLiveUrl(f.project.liveUrl) && (
                        <a
                          href={f.project.liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-3 text-sm text-white hover:bg-white/5"
                        >
                          Live site <ArrowIcon direction="up-right" />
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              </li>
            );
          })}
        </ol>
      </div>

      <CaseStudy item={caseItem} onClose={() => setCaseItem(null)} />
    </section>
  );
}

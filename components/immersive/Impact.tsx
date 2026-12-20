"use client";

import { useRef } from "react";
import { depthScroll, gsap, MQ, rackFocus, useGSAP } from "./gsap";
import { blogCaseStudy, featured, hasLiveUrl, impactIntro, impactThemes, optimizedImage, type ImpactTheme } from "./data";
import { ArrowIcon } from "./Icons";

const accent: Record<ImpactTheme["key"], string> = {
  build: "from-volt-cyan to-volt",
  automate: "from-iris-soft to-iris",
  scale: "from-fuchsia-300 to-iris-soft",
};

function Stage({ theme }: { theme: ImpactTheme }) {
  if (theme.key === "automate") {
    return (
      <div className="stage-inner relative grid gap-4">
        <ol className="relative flex flex-col gap-2.5 pl-6">
          <span aria-hidden="true" className="absolute bottom-4 left-[7px] top-4 w-px bg-gradient-to-b from-iris-soft/0 via-iris-soft/60 to-iris-soft/0" />
          {theme.projects.map((p) => (
            <li key={p.title} className="stage-tile im-glass relative rounded-2xl px-4 py-3">
              <span
                aria-hidden="true"
                className="absolute -left-[22px] top-5 h-3 w-3 rounded-full border-2 border-ink-950 bg-iris-soft shadow-[0_0_14px_rgba(167,139,250,.9)]"
              />
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                {blogCaseStudy[p.title] ? (
                  <a
                    href={blogCaseStudy[p.title]}
                    className="font-display text-base font-semibold text-white underline decoration-iris-soft/50 underline-offset-4 hover:decoration-white"
                  >
                    {p.title}
                  </a>
                ) : (
                  <span className="font-display text-base font-semibold text-white">{p.title}</span>
                )}
                <span className="font-mono text-[10px] uppercase tracking-widest text-slate-500">
                  {p.tags
                    .filter((t) => t !== "AI Automation")
                    .slice(0, 2)
                    .join(" · ")}
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-sm text-slate-400 lg:motion-safe:line-clamp-1">{p.description}</p>
            </li>
          ))}
        </ol>
        {theme.products && (
          <div className="stage-tile flex flex-wrap gap-3">
            {theme.products.map((p) => (
              <a
                key={p.name}
                href={p.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-1 items-center justify-between gap-3 rounded-2xl border border-iris-soft/25 bg-iris/10 px-4 py-3 hover:border-iris-soft/60"
              >
                <span>
                  <span className="block text-sm font-semibold text-white">{p.name}</span>
                  <span className="block text-xs text-slate-400">{p.description}</span>
                </span>
                <ArrowIcon direction="up-right" className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-white" />
              </a>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="stage-inner grid gap-4">
      <ul className="grid grid-cols-2 gap-3">
        {theme.projects.map((p) => {
          const img = optimizedImage(p.image, "sm");
          const inner = (
            <>
              <div className="relative aspect-[16/9] overflow-hidden rounded-xl bg-ink-800">
                {img ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={img}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full items-end bg-[radial-gradient(circle_at_30%_20%,rgba(56,189,248,.35),transparent_60%)] p-3">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-slate-400">{p.tags.join(" · ")}</span>
                  </div>
                )}
              </div>
              <span className="mt-2.5 block truncate text-sm font-medium text-white">{p.title.replace(/ - .*/, "")}</span>
            </>
          );
          return (
            <li key={p.title} className="stage-tile">
              {hasLiveUrl(p.liveUrl) ? (
                <a href={p.liveUrl} target="_blank" rel="noopener noreferrer" className="group block" aria-label={`${p.title} (opens live site)`}>
                  {inner}
                </a>
              ) : (
                <div className="group">{inner}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function Impact() {
  const root = useRef<HTMLElement>(null);
  const handoffImg = optimizedImage(featured[featured.length - 1].project.image);

  useGSAP(
    () => {
      const q = gsap.utils.selector(root);
      const mm = gsap.matchMedia();

      mm.add(MQ.desktop, () => {
        const themes = q(".impact-theme");
        const words = q(".impact-word");
        gsap.set(themes, { position: "absolute", inset: 0 });
        gsap.set(themes.slice(1), { autoAlpha: 0 });
        gsap.set(q(".handoff"), { autoAlpha: 1 });

        const tl = gsap.timeline({
          defaults: { ease: "power2.inOut" },
          scrollTrigger: { trigger: q(".impact-pin")[0], start: "top top", end: "+=260%", pin: true, scrub: 0.9 },
        });

        // D. The last project screenshot arrives full-bleed and folds into the BUILD stage.
        tl.fromTo(
          q(".handoff"),
          { clipPath: "inset(0% 0% 0% 0% round 0px)", opacity: 0.4 },
          { clipPath: "inset(30% 6% 22% 52% round 24px)", opacity: 0, duration: 0.7 },
          0,
        )
          .from(q(".impact-head > *"), { opacity: 0, y: 30, stagger: 0.05, duration: 0.4 }, 0.2)
          .from(words, { opacity: 0, xPercent: -12, stagger: 0.06, duration: 0.4 }, 0.25)
          .from(themes[0].querySelectorAll(".theme-copy > *, .stage-tile"), { opacity: 0, y: 40, stagger: 0.04, duration: 0.4 }, 0.35)
          .to(q(".impact-progress"), { scaleY: 1 / 3, duration: 0.6, ease: "none" }, 0.2);

        // Theme changes.
        [1, 2].forEach((i) => {
          const at = 1 + (i - 1) * 1.1;
          tl.to(themes[i - 1].querySelectorAll(".theme-copy > *, .stage-tile"), { opacity: 0, y: -40, stagger: 0.02, duration: 0.35 }, at)
            .set(themes[i - 1], { autoAlpha: 0 }, at + 0.4)
            .set(themes[i], { autoAlpha: 1 }, at + 0.3)
            .from(themes[i].querySelectorAll(".theme-copy > *, .stage-tile"), { opacity: 0, y: 50, stagger: 0.04, duration: 0.45 }, at + 0.3)
            .to(words[i - 1], { color: "rgba(148,163,184,0.18)", duration: 0.3 }, at)
            .to(words[i], { color: "#ffffff", duration: 0.3 }, at + 0.2)
            .to(q(".impact-progress"), { scaleY: (i + 1) / 3, duration: 0.6, ease: "none" }, at);
        });

        // E. Project tiles scatter outward, handing over to the engineering world.
        tl.to(
          themes[2].querySelectorAll(".stage-tile"),
          {
            x: (i) => (i % 2 ? 1 : -1) * gsap.utils.random(120, 320),
            y: (i) => (i < 2 ? -1 : 1) * gsap.utils.random(80, 220),
            rotate: () => gsap.utils.random(-14, 14),
            scale: 0.6,
            opacity: 0,
            duration: 0.6,
            ease: "power2.in",
          },
          "+=0.25",
        );
      });

      mm.add(MQ.compact, () => {
        rackFocus(q(".impact-head > *"), q(".impact-head")[0]);
        q(".impact-theme").forEach((t) => {
          rackFocus(t.querySelectorAll(".theme-copy > *"), t, { stagger: 0.06 });
          // Tiles arrive from alternating sides of the frame, out of depth.
          t.querySelectorAll(".stage-tile").forEach((tile, i) => {
            depthScroll(tile, { rotateX: 20, rotateY: i % 2 ? -50 : 50, z: -380, exit: false, origin: i % 2 ? "100% 50%" : "0% 50%" });
          });
        });
      });

      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section id="impact" ref={root} aria-labelledby="impact-title" className="relative bg-ink-950">
      <span id="services" className="absolute top-0" aria-hidden="true" />
      <span id="testimonials" className="absolute top-0" aria-hidden="true" />

      <div className="impact-pin im-noise relative overflow-hidden lg:motion-safe:h-[100svh]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={handoffImg}
          alt=""
          aria-hidden="true"
          className="handoff pointer-events-none invisible absolute inset-0 z-20 hidden h-full w-full object-cover object-top lg:motion-safe:block"
        />
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="absolute right-[-10%] top-[10%] h-[60vh] w-[60vh] rounded-full bg-iris/20 blur-[140px]" />
          <div className="absolute bottom-[-10%] left-[20%] h-[50vh] w-[50vh] rounded-full bg-volt/15 blur-[140px]" />
        </div>

        <div className="relative mx-auto flex h-full max-w-7xl flex-col px-5 py-24 sm:px-8 lg:motion-safe:py-20">
          <div className="impact-head grid gap-4 lg:grid-cols-[1fr_1fr] lg:items-end lg:gap-12">
            <div>
              <p className="im-eyebrow">03 · Engineering and business impact</p>
              <h2 id="impact-title" className="mt-4 font-display text-[clamp(2.2rem,4.2vw,3.5rem)] font-semibold leading-[1] tracking-[-0.04em] text-white">
                {impactIntro.title}
              </h2>
            </div>
            <p className="max-w-xl text-[15px] leading-relaxed text-slate-400">{impactIntro.brands}</p>
          </div>

          <div className="impact-body relative mt-12 grid flex-1 gap-10 lg:motion-safe:mt-12 lg:motion-safe:grid-cols-[250px_1fr]">
            {/* Desktop progress words */}
            <div className="relative hidden lg:motion-safe:block" aria-hidden="true">
              <span className="absolute left-0 top-1 h-[calc(100%-8px)] w-px bg-white/10" />
              <span className="impact-progress absolute left-0 top-1 h-[calc(100%-8px)] w-px origin-top scale-y-0 bg-gradient-to-b from-volt-cyan via-iris-soft to-fuchsia-300" />
              <ul className="flex flex-col gap-3 pl-6">
                {impactThemes.map((t, i) => (
                  <li
                    key={t.key}
                    className="impact-word font-display text-[clamp(2rem,3vw,2.75rem)] font-semibold uppercase leading-[1.05] tracking-[-0.03em]"
                    style={{ color: i === 0 ? "#fff" : "rgba(148,163,184,0.18)" }}
                  >
                    {t.word}
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative flex flex-col gap-24 lg:motion-safe:block">
              {impactThemes.map((t) => (
                <article key={t.key} className="impact-theme grid items-start gap-8 lg:grid-cols-[1fr_1.15fr] lg:gap-12" aria-labelledby={`theme-${t.key}`}>
                  <div className="theme-copy">
                    <h3 id={`theme-${t.key}`} className="font-display text-sm font-semibold uppercase tracking-[0.2em]">
                      <span className={`bg-gradient-to-r ${accent[t.key]} bg-clip-text text-transparent`}>{t.word}</span>
                    </h3>
                    <p className="mt-3 font-display text-2xl font-medium leading-snug tracking-tight text-white sm:text-3xl">{t.tagline}</p>
                    <p className="mt-4 text-[15px] leading-relaxed text-slate-400">{t.description}</p>
                    <ul className="mt-5 flex flex-wrap gap-2">
                      {t.capabilities.map((c) => (
                        <li key={c} className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-300">
                          {c}
                        </li>
                      ))}
                    </ul>
                    {t.quotes.map((qt, qi) => (
                      <figure key={qt.name} className={`mt-6 border-l border-white/15 pl-4 ${qi > 0 ? "lg:motion-safe:hidden" : ""}`}>
                        <blockquote className="text-sm italic leading-relaxed text-slate-300">&ldquo;{qt.content}&rdquo;</blockquote>
                        <figcaption className="mt-2 text-xs text-slate-500">
                          {qt.name}, {qt.role}
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                  <Stage theme={t} />
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

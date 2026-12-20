"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { depthScroll, gsap, MQ, rackFocus, useGSAP } from "./gsap";
import { background, disciplines, processSteps } from "./data";
import { projectTypes, techRecommendations } from "./techStackData";

function DisciplineExplorer() {
  const [active, setActive] = useState(0);
  const panels = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const select = (i: number) => {
    setActive(i);
    requestAnimationFrame(() => {
      const chips = panels.current?.querySelectorAll(`[data-panel="${i}"] .tool-chip`);
      if (chips && window.matchMedia(MQ.motion).matches) {
        gsap.fromTo(chips, { opacity: 0, scale: 0.6, y: 16 }, { opacity: 1, scale: 1, y: 0, stagger: 0.025, duration: 0.5, ease: "back.out(2)" });
      }
    });
  };

  const onKey = (e: KeyboardEvent) => {
    const n = disciplines.length;
    const next =
      e.key === "ArrowDown" || e.key === "ArrowRight" ? (active + 1) % n : e.key === "ArrowUp" || e.key === "ArrowLeft" ? (active - 1 + n) % n : null;
    if (next === null) return;
    e.preventDefault();
    select(next);
    tabs.current[next]?.focus();
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr] lg:gap-10">
      <div
        role="tablist"
        aria-label="Engineering disciplines"
        aria-orientation="vertical"
        onKeyDown={onKey}
        className="im-scrollbar-none -mx-5 flex gap-2 overflow-x-auto px-5 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0"
      >
        {disciplines.map((d, i) => (
          <button
            key={d.key}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            role="tab"
            id={`tab-${d.key}`}
            aria-selected={active === i}
            aria-controls={`panel-${d.key}`}
            tabIndex={active === i ? 0 : -1}
            onClick={() => select(i)}
            className={`group flex shrink-0 items-center gap-4 rounded-2xl border px-4 py-3 text-left lg:px-5 lg:py-4 ${
              active === i ? "border-white/20 bg-white/[0.06]" : "border-transparent hover:bg-white/[0.03]"
            }`}
          >
            <span className={`font-mono text-xs ${active === i ? "text-volt-cyan" : "text-slate-600"}`}>0{i + 1}</span>
            <span className={`text-sm font-medium lg:text-base ${active === i ? "text-white" : "text-slate-400 group-hover:text-slate-200"}`}>{d.title}</span>
          </button>
        ))}
      </div>

      <div ref={panels} className="relative min-h-[340px] overflow-hidden rounded-3xl border border-white/10 bg-ink-900/80 p-6 sm:p-10">
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-iris/20 blur-[90px]" />
        {disciplines.map((d, i) => (
          <div key={d.key} data-panel={i} role="tabpanel" id={`panel-${d.key}`} aria-labelledby={`tab-${d.key}`} hidden={active !== i} className="relative">
            <h3 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">{d.title}</h3>
            <p className="mt-2 max-w-xl text-slate-400">{d.summary}</p>
            <ul className="mt-8 flex flex-wrap gap-2.5">
              {d.tools.map((t, j) => (
                <li
                  key={t}
                  className={`tool-chip rounded-full border px-4 py-2 text-sm ${
                    j < 4 ? "border-volt-soft/30 bg-volt/10 text-sky-100" : "border-white/10 bg-white/[0.03] text-slate-300"
                  }`}
                >
                  {t}
                </li>
              ))}
            </ul>
            <p className="mt-8 text-sm text-slate-500">
              <span className="im-eyebrow mr-3 !text-[10px]">Seen in</span>
              {d.examples.join(" · ")}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function StackMatcher() {
  const [picked, setPicked] = useState<string | null>(null);
  const stacks = picked ? techRecommendations[picked] : null;
  const type = projectTypes.find((p) => p.id === picked);

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr] lg:gap-10">
      <div role="group" aria-label="What are you building?" className="grid grid-cols-2 gap-2 lg:grid-cols-1">
        {projectTypes.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={picked === p.id}
            onClick={() => setPicked(p.id)}
            className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-left text-sm ${
              picked === p.id ? "border-white/25 bg-white/[0.07] text-white" : "border-white/5 text-slate-400 hover:border-white/15 hover:text-slate-200"
            }`}
          >
            <span aria-hidden="true">{p.icon}</span>
            {p.name}
          </button>
        ))}
      </div>
      <div className="min-h-[340px] rounded-3xl border border-white/10 bg-ink-900/80 p-6 sm:p-10" aria-live="polite">
        {!stacks || !type ? (
          <div className="flex h-full flex-col justify-center">
            <p className="font-display text-2xl font-semibold tracking-tight text-white">Find your ideal tech stack</p>
            <p className="mt-2 max-w-md text-slate-400">Pick what you&apos;re building and see the stack I would reach for, and why.</p>
          </div>
        ) : (
          <div>
            <p className="im-eyebrow">Recommended stack</p>
            <h3 className="mt-2 font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">{type.name}</h3>
            <p className="mt-1 text-slate-400">{type.description}</p>
            <div className="mt-8 grid gap-6 sm:grid-cols-2">
              {stacks.map((s) => (
                <div key={s.category}>
                  <h4 className="im-eyebrow !text-[10px]">{s.category}</h4>
                  <ul className="mt-3 flex flex-col gap-2">
                    {s.technologies.map((t) => (
                      <li key={t.name} className="flex items-baseline justify-between gap-3 border-b border-white/5 pb-2 text-sm">
                        <span className="text-white">{t.name}</span>
                        <span className="text-right text-xs text-slate-500">{t.reason}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <a href="#contact" className="mt-8 inline-flex rounded-full bg-white px-5 py-2.5 text-sm font-medium text-ink-950 hover:bg-violet-100">
              Discuss this build
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

export default function EngineeringWorld() {
  const root = useRef<HTMLElement>(null);
  const [mode, setMode] = useState<"discipline" | "stack">("discipline");

  useGSAP(
    () => {
      const q = gsap.utils.selector(root);
      const mm = gsap.matchMedia();

      // E (second half): scattered elements gather into the capability constellation.
      mm.add(MQ.desktop, () => {
        gsap.from(q("[data-panel='0'] .tool-chip"), {
          x: () => gsap.utils.random(-400, 400),
          y: () => gsap.utils.random(-260, 120),
          rotate: () => gsap.utils.random(-25, 25),
          opacity: 0,
          scale: 0.5,
          ease: "power3.out",
          stagger: 0.015,
          scrollTrigger: { trigger: q(".world-explorer")[0], start: "top 95%", end: "top 35%", scrub: 0.8 },
        });
        gsap.fromTo(
          q(".process-line"),
          { scaleX: 0 },
          { scaleX: 1, ease: "none", scrollTrigger: { trigger: q(".process")[0], start: "top 85%", end: "bottom 60%", scrub: true } },
        );
      });

      mm.add(MQ.motion, () => {
        rackFocus(q(".world-head > *"), q(".world-head")[0]);
        gsap.from(q(".process-step"), {
          opacity: 0,
          y: 30,
          stagger: 0.1,
          duration: 0.8,
          ease: "power3.out",
          scrollTrigger: { trigger: q(".process")[0], start: "top 80%" },
        });
      });

      // Touch screens: the explorer panel and each process step come out of depth.
      mm.add(MQ.compact, () => {
        depthScroll(q(".world-explorer")[0], { rotateX: 30, z: -240, exit: false });
        gsap.from(q("[data-panel='0'] .tool-chip"), {
          z: () => gsap.utils.random(-600, -200),
          rotateY: () => gsap.utils.random(-60, 60),
          opacity: 0,
          transformPerspective: 600,
          stagger: 0.03,
          duration: 1,
          ease: "expo.out",
          scrollTrigger: { trigger: q(".world-explorer")[0], start: "top 70%" },
        });
      });

      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section id="expertise" ref={root} aria-labelledby="world-title" className="relative bg-ink-950 py-24 lg:py-32">
      <span id="skills" className="absolute top-0" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 im-grid opacity-60" aria-hidden="true" />

      <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
        <div className="world-head flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="im-eyebrow">04 · My engineering world</p>
            <h2 id="world-title" className="mt-4 font-display text-[clamp(2.4rem,6vw,5rem)] font-semibold leading-[0.98] tracking-[-0.04em] text-white">
              The stack behind <span className="im-gradient-text">the systems.</span>
            </h2>
            <p className="mt-5 text-lg text-slate-400">Mastering technologies and methodologies that drive innovation and business success.</p>
          </div>
          <div role="group" aria-label="Explore mode" className="inline-flex shrink-0 self-start rounded-full border border-white/10 p-1 lg:self-auto">
            {(
              [
                ["discipline", "By discipline"],
                ["stack", "What are you building?"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                aria-pressed={mode === k}
                onClick={() => setMode(k)}
                className={`rounded-full px-4 py-2 text-sm ${mode === k ? "bg-white text-ink-950" : "text-slate-400 hover:text-white"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="world-explorer mt-12">
          <div hidden={mode !== "discipline"}>
            <DisciplineExplorer />
          </div>
          {mode === "stack" && <StackMatcher />}
        </div>

        {/* Engineering process (former "How I Work"). */}
        <div className="process relative mt-24">
          <h3 className="im-eyebrow">How I work</h3>
          <div className="relative mt-8">
            <span aria-hidden="true" className="absolute left-0 right-0 top-[11px] hidden h-px bg-white/10 md:block" />
            <span
              aria-hidden="true"
              className="process-line absolute left-0 right-0 top-[11px] hidden h-px origin-left bg-gradient-to-r from-volt-cyan via-iris-soft to-fuchsia-300 md:block"
            />
            <ol className="grid gap-8 md:grid-cols-5 md:gap-6">
              {processSteps.map((s, i) => (
                <li key={s.title} className="process-step relative pl-8 md:pl-0">
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-0 grid h-6 w-6 place-items-center rounded-full border border-white/20 bg-ink-950 md:relative"
                  >
                    <span className="h-2 w-2 rounded-full bg-gradient-to-br from-volt-cyan to-iris-soft" />
                  </span>
                  <p className="font-mono text-[11px] text-slate-500 md:mt-5">0{i + 1}</p>
                  <p className="mt-1 font-display text-xl font-semibold text-white">{s.title}</p>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{s.description}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* Former "Education & Honors" and professional skills. */}
        <details className="group mt-16 rounded-3xl border border-white/10 bg-ink-900/60 open:bg-ink-900/90">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-5 sm:px-8 [&::-webkit-details-marker]:hidden">
            <span>
              <span className="block font-display text-lg font-semibold text-white">Background</span>
              <span className="block text-sm text-slate-400">Education, certifications and professional skills</span>
            </span>
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5 text-slate-400 transition-transform group-open:rotate-180"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden="true"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </summary>
          <div className="grid gap-10 border-t border-white/10 px-6 py-8 sm:px-8 md:grid-cols-3">
            <div>
              <h4 className="im-eyebrow">Education</h4>
              <ul className="mt-4 flex flex-col gap-4">
                {background.education.map((e) => (
                  <li key={e.title}>
                    <p className="text-sm font-medium text-white">{e.title}</p>
                    <p className="text-sm text-slate-400">{e.place}</p>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="im-eyebrow">Certifications and honours</h4>
              <ul className="mt-4 flex flex-col gap-3">
                {background.certifications.map((c) => (
                  <li key={c} className="text-sm text-slate-200">
                    {c}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="im-eyebrow">Professional skills</h4>
              <ul className="mt-4 flex flex-wrap gap-2">
                {background.professional.map((p) => (
                  <li key={p} className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-300">
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </details>
      </div>
    </section>
  );
}

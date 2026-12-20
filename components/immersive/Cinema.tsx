"use client";

import { useEffect, useRef, useState } from "react";
import Lenis from "lenis";
import { gsap, MQ, ScrollTrigger, TITLES_DONE, useGSAP } from "./gsap";
import { experiences, roles } from "./data";

/**
 * The film layer over the homepage: opening titles, letterbox cuts between
 * the five experiences, grain and vignette, a camera HUD, a cursor spotlight
 * and inertial scrolling on desktop. Everything here is decorative
 * (aria-hidden) and switches off under reduced motion.
 */

const FPS = 24;
const pad = (n: number) => String(n).padStart(2, "0");
/** Scroll position as film timecode: 4px of scroll is one frame. */
function timecode(y: number) {
  const f = Math.max(0, Math.floor(y / 4));
  const s = Math.floor(f / FPS);
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(f % FPS)}`;
}


function finishTitles() {
  const d = document.documentElement;
  if (d.dataset.titles === "done") return;
  d.dataset.titles = "done";
  window.dispatchEvent(new Event(TITLES_DONE));
}

function TitleSequence() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (document.documentElement.dataset.titles !== "running") return;
      const q = gsap.utils.selector(root);
      const counter = { v: 0 };
      const tl = gsap.timeline({ defaults: { ease: "expo.out" }, onComplete: finishTitles });
      tl.to(counter, {
        v: 100,
        duration: 1.6,
        ease: "power2.inOut",
        onUpdate: () => {
          const el = q(".ts-count")[0];
          if (el) el.textContent = String(Math.round(counter.v)).padStart(3, "0");
        },
      })
        .from(q(".ts-line"), { opacity: 0, filter: "blur(16px)", scale: 1.08, letterSpacing: "0.4em", stagger: 0.18, duration: 1.1 }, 0.1)
        .to(q(".ts-content"), { opacity: 0, filter: "blur(10px)", scale: 0.96, duration: 0.5, ease: "power2.in" }, 1.65)
        .to(q(".ts-top"), { yPercent: -100, duration: 1, ease: "expo.inOut" }, 1.95)
        .to(q(".ts-bottom"), { yPercent: 100, duration: 1, ease: "expo.inOut" }, 1.95)
        .set(root.current, { autoAlpha: 0 });
      // The hero starts revealing as the shutter opens.
      tl.call(finishTitles, [], 2.15);

      const skip = () => tl.progress(1);
      const events = ["wheel", "touchstart", "keydown"] as const;
      events.forEach((e) => window.addEventListener(e, skip, { once: true, passive: true }));
      return () => events.forEach((e) => window.removeEventListener(e, skip));
    },
    { scope: root },
  );

  return (
    <div ref={root} className="im-titles fixed inset-0 z-[70]" aria-hidden="true">
      <div className="ts-top absolute inset-x-0 top-0 h-1/2 bg-[#020308]" />
      <div className="ts-bottom absolute inset-x-0 bottom-0 h-1/2 bg-[#020308]" />
      <div className="ts-content absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
        <span className="absolute inset-x-0 top-[12vh] h-px bg-white/10" />
        <span className="absolute inset-x-0 bottom-[12vh] h-px bg-white/10" />
        <p className="ts-line im-eyebrow !text-[10px] sm:!text-xs">{roles.join("  ·  ")}</p>
        <p className="ts-line mt-5 font-display text-[clamp(2.4rem,9vw,6rem)] font-semibold leading-none tracking-[-0.04em] text-white">
          Azeez <span className="im-gradient-text">Agbona</span>
        </p>
        <p className="absolute bottom-[calc(12vh+16px)] left-6 font-mono text-[10px] tracking-[0.25em] text-slate-500 sm:left-10">
          REEL <span className="ts-count text-slate-300">000</span>
        </p>
        <p className="absolute bottom-[calc(12vh+16px)] right-6 font-mono text-[10px] tracking-[0.25em] text-slate-500 sm:right-10">
          TAP TO SKIP
        </p>
      </div>
    </div>
  );
}

export default function Cinema() {
  const hud = useRef<HTMLDivElement>(null);
  const bars = useRef<HTMLDivElement>(null);
  const spot = useRef<HTMLDivElement>(null);
  const [chapter, setChapter] = useState(experiences[0]);

  // Inertial scrolling on desktop pointers; touch keeps native scrolling.
  useEffect(() => {
    const mq = window.matchMedia(`${MQ.desktop} and (pointer: fine)`);
    if (!mq.matches) return;
    const lenis = new Lenis({
      lerp: 0.085,
      anchors: { offset: 0 },
      prevent: (node) => !!node.closest?.("dialog, [data-lenis-prevent]"),
    });
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    // Hold the camera still while the titles roll.
    if (document.documentElement.dataset.titles === "running") {
      lenis.stop();
      window.addEventListener(TITLES_DONE, () => lenis.start(), { once: true });
    }
    return () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
    };
  }, []);

  useGSAP(() => {
    const mm = gsap.matchMedia();

    mm.add(MQ.motion, () => {
      const top = bars.current!.children[0];
      const bottom = bars.current!.children[1];
      const caption = bars.current!.querySelectorAll(".cut-caption");
      const triggers: ScrollTrigger[] = [];

      // Letterbox cut: the bars close in, the chapter is slated, then they open.
      let cut: gsap.core.Timeline | null = null;
      const slate = (id: string) => {
        const e = experiences.find((x) => x.id === id);
        if (!e) return;
        setChapter(e);
        cut?.kill();
        cut = gsap
          .timeline()
          .to([top, bottom], { scaleY: 1, duration: 0.45, ease: "expo.out" })
          .fromTo(caption, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.35 }, 0.1)
          .to(caption, { opacity: 0, duration: 0.3 }, 1.05)
          .to([top, bottom], { scaleY: 0, duration: 0.8, ease: "expo.inOut" }, 1.1);
      };

      experiences.slice(1).forEach((e) => {
        const el = document.getElementById(e.id);
        if (!el) return;
        triggers.push(
          ScrollTrigger.create({
            trigger: el,
            start: "top 55%",
            end: "bottom 55%",
            // Measure after the pinned scenes have added their scroll length.
            refreshPriority: -10,
            onEnter: () => slate(e.id),
            onEnterBack: () => slate(e.id),
            onLeaveBack: () => e.id === "work" && setChapter(experiences[0]),
          }),
        );
      });

      // Timecode follows the scroll.
      const tc = hud.current?.querySelector(".hud-tc");
      const onScroll = () => {
        if (tc) tc.textContent = timecode(window.scrollY);
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      onScroll();

      return () => {
        triggers.forEach((t) => t.kill());
        cut?.kill();
        window.removeEventListener("scroll", onScroll);
      };
    });

    // Cursor spotlight, fine pointers only.
    mm.add(`${MQ.desktop} and (pointer: fine)`, () => {
      const el = spot.current!;
      gsap.set(el, { xPercent: -50, yPercent: -50, autoAlpha: 1 });
      const x = gsap.quickTo(el, "x", { duration: 0.8, ease: "power3" });
      const y = gsap.quickTo(el, "y", { duration: 0.8, ease: "power3" });
      const move = (e: PointerEvent) => {
        x(e.clientX);
        y(e.clientY);
      };
      window.addEventListener("pointermove", move);
      return () => window.removeEventListener("pointermove", move);
    });

    return () => mm.revert();
  });

  return (
    <>
      <TitleSequence />

      <div className="im-film pointer-events-none fixed inset-0 z-[45]" aria-hidden="true">
        <div className="im-grain absolute -inset-[50%]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(0,0,0,0.55)_100%)]" />
        <div
          ref={spot}
          className="invisible absolute left-0 top-0 h-[640px] w-[640px] rounded-full bg-[radial-gradient(circle,rgba(167,139,250,0.10),rgba(56,189,248,0.05)_40%,transparent_70%)] mix-blend-screen"
        />
      </div>

      {/* Letterbox bars for section cuts. */}
      <div ref={bars} className="pointer-events-none fixed inset-0 z-[46]" aria-hidden="true">
        <div className="absolute inset-x-0 top-0 h-[9vh] origin-top scale-y-0 bg-[#020308]" />
        <div className="absolute inset-x-0 bottom-0 flex h-[9vh] origin-bottom scale-y-0 items-center justify-center bg-[#020308]">
          <p className="cut-caption font-mono text-[10px] uppercase tracking-[0.35em] text-slate-300 opacity-0 sm:text-xs">
            <span className="text-volt-cyan">Ch. {chapter.index}</span>
            <span className="mx-3 text-slate-600">/</span>
            {chapter.label}
          </p>
        </div>
      </div>

      {/* Camera HUD. */}
      <div
        ref={hud}
        className="im-hud pointer-events-none fixed bottom-6 left-1/2 z-[44] hidden -translate-x-1/2 items-center gap-4 rounded-full border border-white/10 bg-ink-950/60 px-4 py-2 font-mono text-[10px] tracking-[0.2em] text-slate-400 backdrop-blur-md lg:flex"
        aria-hidden="true"
      >
        <span className="flex items-center gap-2 text-rose-300">
          <span className="im-rec h-1.5 w-1.5 rounded-full bg-rose-500" />
          REC
        </span>
        <span className="hud-tc tabular-nums text-slate-200">00:00:00:00</span>
        <span className="h-3 w-px bg-white/15" />
        <span className="uppercase">
          Ch. {chapter.index} · {chapter.label}
        </span>
      </div>
    </>
  );
}

"use client";

import { useRef } from "react";
import { siteConfig } from "@/config/site";
import { afterTitles, gsap, MQ, rackFocus, useGSAP } from "./gsap";
import { clients, indicators, positioning, roles, supporting } from "./data";
import { ArrowIcon, BrandIcon, type Brand } from "./Icons";

const socials: { name: Brand; label: string; url: string }[] = [
  { name: "GitHub", label: "GitHub", url: siteConfig.social.github },
  { name: "LinkedIn", label: "LinkedIn", url: siteConfig.social.linkedin },
  { name: "X", label: "X (Twitter)", url: siteConfig.social.twitter },
];

// Labels that float around the core: the four products, then the disciplines.
const orbitLabels = [
  { text: "CliqPOS", kind: "Product", x: "8%", y: "22%" },
  { text: "Dental AI Hub", kind: "Product", x: "70%", y: "12%" },
  { text: "RUNVAX", kind: "Product", x: "80%", y: "66%" },
  { text: "RestoVax", kind: "Product", x: "14%", y: "76%" },
  { text: "AI agents", kind: "Automate", x: "44%", y: "4%" },
  { text: "Enterprise systems", kind: "Build", x: "-4%", y: "50%" },
  { text: "Growth systems", kind: "Scale", x: "56%", y: "88%" },
];

function Orbit() {
  return (
    <div className="orbit pointer-events-none absolute inset-0" aria-hidden="true">
      <div className="orbit-in absolute inset-0">
        <div className="orbit-rings absolute inset-0 [perspective:1200px]">
          <div className="orbit-plane absolute inset-0 [transform-style:preserve-3d] [transform:rotateX(64deg)_rotateZ(-12deg)]">
            {[100, 74, 50].map((size, i) => (
              <div
                key={size}
                className={`absolute left-1/2 top-1/2 rounded-full border ${i === 0 ? "border-white/[0.07]" : i === 1 ? "border-iris-soft/20" : "border-volt-soft/25"} ${i % 2 ? "im-spin-slower" : "im-spin-slow"}`}
                style={{
                  width: `${size}%`,
                  height: `${size}%`,
                  marginLeft: `-${size / 2}%`,
                  marginTop: `-${size / 2}%`,
                }}
              >
                <span
                  className={`absolute -top-1 left-1/2 h-2 w-2 rounded-full ${i === 1 ? "bg-iris-soft" : "bg-volt-cyan"} shadow-[0_0_16px_4px_rgba(96,165,250,0.6)]`}
                />
                {i !== 1 && <span className="absolute -bottom-1 left-[30%] h-1.5 w-1.5 rounded-full bg-white/70" />}
              </div>
            ))}
          </div>
        </div>
        <div className="orbit-core absolute left-1/2 top-1/2 h-[30%] w-[30%] -translate-x-1/2 -translate-y-1/2 rounded-full">
          <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_35%_30%,#c4b5fd_0%,#7c3aed_35%,#1e3a8a_70%,transparent_72%)] opacity-90 blur-[1px]" />
          <div className="im-pulse absolute -inset-[40%] rounded-full bg-[radial-gradient(circle,rgba(124,58,237,0.35),transparent_60%)]" />
        </div>
        <div className="orbit-labels absolute inset-0">
          {orbitLabels.map((l) => (
            <span
              key={l.text}
              className="orbit-label im-glass absolute hidden items-center gap-2 whitespace-nowrap rounded-full px-3 py-1.5 text-xs text-slate-200 sm:inline-flex"
              style={{ left: l.x, top: l.y }}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${l.kind === "Product" ? "bg-volt-cyan" : "bg-iris-soft"}`} />
              {l.text}
              <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">{l.kind}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Intro() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const q = gsap.utils.selector(root);
      const mm = gsap.matchMedia();

      // Entrance: plays as the title-sequence shutter opens (or on load).
      mm.add(MQ.motion, () => {
        const intro = gsap
          .timeline({ paused: true, defaults: { ease: "expo.out", duration: 1.2 } })
          .from(q(".orbit-in"), { opacity: 0, scale: 0.6, rotate: -25, duration: 2.4 }, 0)
          .from(q(".intro-role"), { opacity: 0, y: 14, filter: "blur(8px)", stagger: 0.08, duration: 0.9 }, 0.15)
          .from(
            q(".name-line"),
            {
              yPercent: 115,
              rotateX: -70,
              transformOrigin: "50% 100%",
              transformPerspective: 800,
              filter: "blur(12px)",
              letterSpacing: "0.08em",
              stagger: 0.12,
              duration: 1.6,
              clearProps: "filter",
            },
            0.25,
          )
          .from(q(".intro-fade"), { opacity: 0, y: 24, stagger: 0.1 }, 0.7)
          .from(q(".orbit-label"), { opacity: 0, scale: 0.8, stagger: 0.07, duration: 0.8 }, 0.9);
        const stop = afterTitles(() => intro.play());

        // Mouse parallax on the orbit labels: subtle depth.
        const labels = q(".orbit-label");
        const movers = labels.map((el, i) => ({
          x: gsap.quickTo(el, "x", { duration: 1.2, ease: "power3" }),
          y: gsap.quickTo(el, "y", { duration: 1.2, ease: "power3" }),
          depth: 10 + (i % 3) * 10,
        }));
        const onMove = (e: PointerEvent) => {
          const nx = e.clientX / window.innerWidth - 0.5;
          const ny = e.clientY / window.innerHeight - 0.5;
          movers.forEach((m) => {
            m.x(nx * m.depth);
            m.y(ny * m.depth);
          });
        };
        window.addEventListener("pointermove", onMove);
        return () => {
          stop();
          window.removeEventListener("pointermove", onMove);
        };
      });

      // Desktop scroll zoom: the camera dives through the orbit core and the
      // credibility indicators emerge from the light on the other side.
      mm.add(MQ.desktop, () => {
        const layer = q(".indicator-layer")[0];
        const orbit = q(".orbit")[0];
        const flash = q(".zoom-flash")[0];
        gsap.set(layer, { position: "absolute", inset: 0, autoAlpha: 0 });
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: q(".intro-stage")[0],
            start: "top top",
            end: "+=170%",
            pin: true,
            scrub: 0.8,
            invalidateOnRefresh: true,
          },
        });
        // Everything in front of the lens streams past it.
        tl.to(q(".hero-copy"), { scale: 1.5, xPercent: -10, filter: "blur(12px)", autoAlpha: 0, transformOrigin: "0% 50%", duration: 0.35, ease: "power2.in" }, 0)
          .to(q(".orbit-labels"), { scale: 2.2, autoAlpha: 0, duration: 0.3, ease: "power2.in" }, 0)
          .to(q(".client-strip"), { autoAlpha: 0, y: 40, duration: 0.2 }, 0)
          .to(q(".intro-grid"), { scale: 3, autoAlpha: 0, duration: 0.6, ease: "power2.in" }, 0)
          // The orbit drifts to the centre of frame, then the core fills it.
          .to(
            orbit,
            {
              x: () => {
                const r = orbit.getBoundingClientRect();
                return window.innerWidth / 2 - (r.left + r.width / 2);
              },
              duration: 0.3,
              ease: "power1.inOut",
            },
            0,
          )
          .to(q(".orbit-rings"), { scale: 5, autoAlpha: 0, duration: 0.5, ease: "power2.in" }, 0.15)
          .to(q(".orbit-core"), { scale: 16, duration: 0.55, ease: "power2.in" }, 0.15)
          // Through the light...
          .to(flash, { autoAlpha: 1, duration: 0.12 }, 0.58)
          .set(orbit, { autoAlpha: 0 }, 0.7)
          .set(layer, { autoAlpha: 1 }, 0.7)
          // ...and out into the next scene.
          .fromTo(layer, { scale: 0.7, filter: "blur(16px)" }, { scale: 1, filter: "blur(0px)", duration: 0.3, ease: "power2.out" }, 0.7)
          .to(flash, { autoAlpha: 0, duration: 0.25 }, 0.7)
          .from(q(".statement-word"), { opacity: 0.08, yPercent: 40, stagger: 0.015, duration: 0.25 }, 0.75)
          .from(q(".indicator"), { opacity: 0, y: 60, stagger: 0.04, duration: 0.25 }, 0.88);

        q(".indicator-value").forEach((el) => {
          const target = Number(el.dataset.value);
          const suffix = el.dataset.suffix ?? "";
          const counter = { v: 0 };
          tl.fromTo(
            counter,
            { v: 0 },
            {
              v: target,
              duration: 0.3,
              onUpdate: () => (el.textContent = `${Math.round(counter.v)}${suffix}`),
            },
            0.9,
          );
        });
      });

      // Phones and tablets: a scrubbed 3D camera move instead of a pinned scene.
      mm.add(MQ.compact, () => {
        const stage = q(".intro-stage")[0];
        const orbit = q(".orbit")[0];

        // The hero copy tips back into depth as you scroll past it.
        gsap.set(q(".hero-copy"), { transformPerspective: 900, transformOrigin: "50% 0%" });
        gsap.to(q(".hero-copy"), {
          rotateX: 32,
          z: -220,
          y: -40,
          opacity: 0.1,
          ease: "none",
          scrollTrigger: { trigger: q(".hero-copy")[0], start: "top 12%", end: "bottom top", scrub: 0.6 },
        });

        // Scroll zoom: the orbit holds mid-screen, swings face-on, then the
        // camera dives through its core into a flash of light.
        const zoom = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: { trigger: q(".orbit-box")[0], start: "center center", end: "+=120%", pin: true, scrub: 0.8 },
        });
        zoom
          .fromTo(q(".orbit-plane"), { rotateX: 78, rotateZ: -40 }, { rotateX: 20, rotateZ: 20, duration: 0.4 }, 0)
          .fromTo(q(".orbit-core"), { scale: 0.7 }, { scale: 1, duration: 0.35 }, 0)
          .to(q(".orbit-rings"), { scale: 4, autoAlpha: 0, duration: 0.45, ease: "power2.in" }, 0.35)
          .to(q(".orbit-core"), { scale: 18, duration: 0.5, ease: "power2.in" }, 0.35)
          .to(q(".zoom-flash"), { autoAlpha: 1, duration: 0.15 }, 0.65)
          .set(q(".orbit-core"), { autoAlpha: 0 }, 0.8)
          .to(q(".zoom-flash"), { autoAlpha: 0, duration: 0.2 }, 0.8);

        // Android exposes device tilt without a prompt: let the phone steer the orbit.
        gsap.set(orbit, { transformPerspective: 900 });
        const rx = gsap.quickTo(orbit, "rotateX", { duration: 0.8, ease: "power3" });
        const ry = gsap.quickTo(orbit, "rotateY", { duration: 0.8, ease: "power3" });
        const onTilt = (e: DeviceOrientationEvent) => {
          if (e.beta == null || e.gamma == null) return;
          ry(gsap.utils.clamp(-18, 18, e.gamma * 0.6));
          rx(gsap.utils.clamp(-14, 14, (e.beta - 45) * -0.4));
        };
        window.addEventListener("deviceorientation", onTilt);

        // The positioning statement racks into focus; the figures flip in like a split-flap board.
        rackFocus(q(".statement-word"), q(".indicator-layer")[0], { stagger: 0.03 });
        gsap.from(q(".indicator"), {
          rotateX: -95,
          transformOrigin: "50% 0%",
          transformPerspective: 700,
          opacity: 0,
          stagger: 0.07,
          duration: 1.1,
          ease: "back.out(1.4)",
          scrollTrigger: { trigger: q("dl")[0], start: "top 85%" },
        });
        // A gentle push-in on the whole stage background as it leaves.
        gsap.to(q(".intro-grid"), { scale: 1.4, ease: "none", scrollTrigger: { trigger: stage, start: "top top", end: "bottom top", scrub: true } });

        return () => window.removeEventListener("deviceorientation", onTilt);
      });

      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section id="intro" ref={root} aria-labelledby="intro-title" className="relative">
      {/* Old in-page anchors keep working. */}
      <span id="hero" className="absolute top-0" aria-hidden="true" />
      <span id="about" className="absolute top-0" aria-hidden="true" />

      <div className="intro-stage im-noise relative overflow-hidden lg:motion-safe:h-[100svh] lg:motion-safe:min-h-[680px]">
        {/* Background depth */}
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="absolute -left-40 top-[-10%] h-[70vh] w-[70vh] rounded-full bg-iris/25 blur-[140px]" />
          <div className="absolute -right-32 bottom-[-20%] h-[70vh] w-[70vh] rounded-full bg-volt/20 blur-[150px]" />
          <div className="intro-grid im-grid absolute inset-0" />
        </div>

        <div className="relative mx-auto grid min-h-[100svh] max-w-7xl items-center gap-10 px-5 pb-28 pt-28 sm:px-8 lg:motion-safe:min-h-0 lg:motion-safe:h-full lg:grid-cols-[1.1fr_1fr] lg:pb-24 lg:pt-24">
          <div className="hero-copy relative z-10">
            <p className="mb-6 flex flex-wrap gap-x-3 gap-y-1">
              {roles.map((r, i) => (
                <span key={r} className="intro-role im-eyebrow">
                  {r}
                  {i < roles.length - 1 && <span className="ml-3 text-slate-600">|</span>}
                </span>
              ))}
            </p>

            <h1 id="intro-title" className="font-display text-[clamp(3.4rem,10vw,8.5rem)] font-semibold leading-[0.9] tracking-[-0.045em] text-white">
              {["Azeez", "Agbona"].map((word) => (
                <span key={word} className="block overflow-hidden pb-[0.06em]">
                  <span className={`name-line inline-block ${word === "Agbona" ? "im-gradient-text" : ""}`}>{word}</span>{" "}
                </span>
              ))}
            </h1>

            <p className="intro-fade mt-8 max-w-xl text-lg leading-relaxed text-slate-300 sm:text-xl">{supporting}</p>

            <div className="intro-fade mt-10 flex flex-wrap items-center gap-3">
              <a
                href="#work"
                className="group inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm font-medium text-ink-950 hover:bg-violet-100"
              >
                Explore my work
                <ArrowIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" direction="down" />
              </a>
              <a
                href="#contact"
                className="group inline-flex items-center gap-2 rounded-full border border-white/15 px-6 py-3.5 text-sm font-medium text-white hover:border-white/40 hover:bg-white/5"
              >
                Let&apos;s build something
                <ArrowIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </a>
            </div>

            <ul className="intro-fade mt-10 flex items-center gap-2" aria-label="Social profiles">
              {socials.map((s) => (
                <li key={s.name}>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.label}
                    className="grid h-10 w-10 place-items-center rounded-full border border-white/10 text-slate-400 hover:border-white/30 hover:text-white"
                  >
                    <BrandIcon name={s.name} />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="orbit-box relative mx-auto aspect-square w-full max-w-[280px] sm:max-w-[460px] lg:max-w-none">
            <Orbit />
          </div>
        </div>

        {/* Scroll zoom: the light the camera passes through between the hero and the indicators. */}
        <div
          aria-hidden="true"
          className="zoom-flash pointer-events-none invisible fixed inset-0 z-[5] bg-[radial-gradient(circle_at_center,#ede9fe_0%,#a78bfa_18%,#7c3aed_38%,#1e1b4b_70%,#04050c_100%)]"
        />

        {/* Credibility indicators. In flow on small screens; on desktop the hero morphs into this layer. */}
        <div className="indicator-layer relative z-10 flex items-center">
          <div className="mx-auto w-full max-w-7xl px-5 pb-28 sm:px-8 lg:pb-24 lg:pt-16">
            <h2 className="max-w-4xl font-display text-[clamp(1.9rem,4.4vw,3.8rem)] font-medium leading-[1.05] tracking-[-0.03em] text-white">
              {positioning.split(" ").map((w, i) => (
                <span key={i}>
                  <span className="statement-word inline-block">{w}</span>{" "}
                </span>
              ))}
            </h2>
            <dl className="mt-12 grid grid-cols-2 gap-px overflow-hidden rounded-3xl border border-white/10 bg-white/10 sm:grid-cols-3 lg:grid-cols-6">
              {indicators.map((s) => (
                <div key={s.label} className="indicator flex flex-col-reverse gap-2 bg-ink-900/90 p-5 sm:p-6">
                  <dt className="text-xs leading-snug text-slate-400 sm:text-sm">{s.label}</dt>
                  <dd
                    className="indicator-value font-display text-4xl font-semibold tracking-tight text-white sm:text-5xl"
                    data-value={s.value}
                    data-suffix={s.suffix}
                  >
                    {s.value}
                    {s.suffix}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        {/* Former "Companies I've worked with" strip: the bridge into the work. */}
        <div className="client-strip absolute inset-x-0 bottom-0 z-10 border-t border-white/5 bg-ink-950/60 py-4 backdrop-blur-sm">
          <p className="sr-only">Companies I&apos;ve worked with</p>
          <div className="flex overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_10%,#000_90%,transparent)]">
            <ul className="im-marquee flex shrink-0 items-center gap-12 pr-12">
              {[...clients, ...clients].map((c, i) => (
                <li key={i} aria-hidden={i >= clients.length ? "true" : undefined} className="flex shrink-0 items-baseline gap-3">
                  <span className="whitespace-nowrap text-sm font-medium text-slate-300">{c.name}</span>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-slate-600">{c.industry}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

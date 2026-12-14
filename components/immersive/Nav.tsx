"use client";

import { useEffect, useState } from "react";
import { siteConfig } from "@/config/site";
import { experiences } from "./data";



/** Which of the five experiences is on screen. */
function useActiveExperience() {
  const [active, setActive] = useState("intro");
  useEffect(() => {
    const els = experiences.map((e) => document.getElementById(e.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setActive(entry.target.id);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return active;
}

export default function Nav() {
  const active = useActiveExperience();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-colors duration-500 ${
          scrolled || open ? "border-b border-white/5 bg-ink-950/75 backdrop-blur-xl" : "bg-transparent"
        }`}
      >
        <nav aria-label="Primary" className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8">
          <a href="#intro" className="group flex items-center gap-3" aria-label={`${siteConfig.name}, back to top`}>
            <span className="relative grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-iris to-volt text-sm font-semibold tracking-tight text-white shadow-[0_0_24px_-4px_rgba(124,58,237,0.8)]">
              AA
            </span>
            <span className="hidden font-display text-[15px] font-medium tracking-tight text-white sm:block">Azeez Agbona</span>
          </a>

          <ul className="hidden items-center gap-1 md:flex">
            {experiences.slice(1, 4).map((e) => (
              <li key={e.id}>
                <a
                  href={`#${e.id}`}
                  aria-current={active === e.id ? "true" : undefined}
                  className={`rounded-full px-4 py-2 text-sm transition-colors ${
                    active === e.id ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
                  }`}
                >
                  {e.label}
                </a>
              </li>
            ))}
            <li>
              <a href="/blog" className="rounded-full px-4 py-2 text-sm text-slate-400 hover:text-white">
                Blog
              </a>
            </li>
          </ul>

          <div className="flex items-center gap-2">
            <a
              href="#contact"
              className="hidden rounded-full bg-white px-5 py-2.5 text-sm font-medium text-ink-950 hover:bg-violet-100 sm:inline-flex"
            >
              Let&apos;s build something
            </a>
            <button
              type="button"
              className="grid h-10 w-10 place-items-center rounded-full border border-white/10 text-white md:hidden"
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen((o) => !o)}
            >
              <span className="relative block h-3 w-4">
                <span className={`absolute left-0 h-px w-4 bg-current transition-transform ${open ? "top-1.5 rotate-45" : "top-0"}`} />
                <span className={`absolute left-0 top-1.5 h-px w-4 bg-current ${open ? "opacity-0" : ""}`} />
                <span className={`absolute left-0 h-px w-4 bg-current transition-transform ${open ? "top-1.5 -rotate-45" : "top-3"}`} />
              </span>
            </button>
          </div>
        </nav>

        <div id="mobile-menu" hidden={!open} className="border-t border-white/5 px-5 pb-6 pt-2 md:hidden">
          <ul className="flex flex-col">
            {experiences.map((e) => (
              <li key={e.id}>
                <a
                  href={`#${e.id}`}
                  onClick={() => setOpen(false)}
                  className="flex items-baseline gap-4 border-b border-white/5 py-4 text-lg text-white"
                >
                  <span className="im-eyebrow">{e.index}</span>
                  {e.label}
                </a>
              </li>
            ))}
            <li>
              <a href="/blog" className="flex items-baseline gap-4 py-4 text-lg text-white">
                <span className="im-eyebrow">→</span>Blog
              </a>
            </li>
          </ul>
        </div>
      </header>

      {/* Five-step experience indicator (replaces the old scroll progress bar). */}
      <nav aria-label="Experiences" className="fixed left-5 top-1/2 z-40 hidden -translate-y-1/2 xl:block">
        <ol className="flex flex-col gap-4">
          {experiences.map((e) => {
            const on = active === e.id;
            return (
              <li key={e.id}>
                <a href={`#${e.id}`} className="group flex items-center gap-3" aria-current={on ? "true" : undefined}>
                  <span
                    className={`block h-px transition-all duration-500 ${on ? "w-8 bg-gradient-to-r from-iris-soft to-volt-cyan" : "w-4 bg-slate-600 group-hover:w-6 group-hover:bg-slate-400"}`}
                  />
                  <span className={`font-mono text-[10px] tracking-[0.2em] transition-colors ${on ? "text-white" : "text-slate-600 group-hover:text-slate-300"}`}>
                    {e.index}
                    <span className="ml-2 hidden uppercase group-hover:inline">{e.label}</span>
                  </span>
                </a>
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}

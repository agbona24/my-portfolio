"use client";

import { useRef, useState, type FormEvent } from "react";
import { siteConfig } from "@/config/site";
import { submitLead } from "@/components/crm/LandingTracker";
import { depthScroll, gsap, MQ, useGSAP } from "./gsap";
import { budgetRanges, projectTypes, timelines } from "./data";
import { ArrowIcon, BrandIcon, MailIcon, PhoneIcon } from "./Icons";

type Intent = "project" | "collaboration" | "question";

const intents: { key: Intent; label: string; leadType: "contact" | "partnership" }[] = [
  { key: "project", label: "Discuss a project", leadType: "contact" },
  { key: "collaboration", label: "Explore collaboration", leadType: "partnership" },
  { key: "question", label: "Ask a question", leadType: "contact" },
];

const statement = "Let's build something that moves your business forward.";

const field =
  "w-full rounded-2xl border border-white/10 bg-ink-950/70 px-4 py-3.5 text-[15px] text-white placeholder:text-slate-500 focus:border-volt-soft focus:outline-none";

export default function LetsBuild() {
  const root = useRef<HTMLElement>(null);
  const [intent, setIntent] = useState<Intent>("project");
  const [form, setForm] = useState({ name: "", email: "", phone: "", projectType: "", budget: "", timeline: "", message: "" });
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const details = () =>
    [
      `Intent: ${intents.find((i) => i.key === intent)!.label}`,
      form.projectType && `Project type: ${form.projectType}`,
      form.budget && `Budget: ${form.budget}`,
      form.timeline && `Timeline: ${form.timeline}`,
      form.phone && `Phone: ${form.phone}`,
      "",
      form.message,
    ]
      .filter(Boolean)
      .join("\n");

  // Same message format the former Booking form sent to WhatsApp.
  const whatsappHref = () => {
    const text = [
      "*New Project Inquiry from Portfolio*",
      "",
      form.name ? `Name: ${form.name}` : null,
      form.email ? `Email: ${form.email}` : null,
      "",
      details(),
      "",
      "---",
      "Sent via Portfolio Website",
    ]
      .filter((l) => l !== null)
      .join("\n");
    return `https://wa.me/${siteConfig.phoneE164.replace("+", "")}?text=${encodeURIComponent(text)}`;
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const botcheck = String(new FormData(e.currentTarget).get("botcheck") ?? "");
    setStatus("loading");
    const ok = await submitLead({
      botcheck: botcheck || undefined,
      name: form.name,
      email: form.email,
      type: intents.find((i) => i.key === intent)!.leadType,
      message: details(),
    });
    if (ok) {
      setStatus("success");
      setForm({ name: "", email: "", phone: "", projectType: "", budget: "", timeline: "", message: "" });
    } else {
      setStatus("error");
    }
  };

  useGSAP(
    () => {
      const q = gsap.utils.selector(root);
      const mm = gsap.matchMedia();
      // F. Cinematic reveal: a line of light draws, the statement rises word by word, then the actions.
      mm.add(MQ.motion, () => {
        const tl = gsap.timeline({ scrollTrigger: { trigger: root.current, start: "top 70%" } });
        tl.fromTo(q(".cta-beam"), { scaleX: 0 }, { scaleX: 1, duration: 1.4, ease: "expo.inOut" })
          .from(q(".cta-glow"), { opacity: 0, scale: 0.6, duration: 1.8, ease: "expo.out" }, 0.2)
          .from(
            q(".cta-word"),
            { yPercent: 110, opacity: 0, rotateX: -80, transformOrigin: "50% 100%", transformPerspective: 700, filter: "blur(10px)", stagger: 0.06, duration: 1.2, ease: "expo.out", clearProps: "filter" },
            0.5,
          )
          .from(q(".cta-reveal"), { opacity: 0, y: 30, stagger: 0.08, duration: 0.9, ease: "power3.out" }, 0.9);
      });
      mm.add(MQ.desktop, () => {
        gsap.to(q(".cta-glow"), { yPercent: -20, ease: "none", scrollTrigger: { trigger: root.current, start: "top bottom", end: "bottom top", scrub: true } });
      });
      mm.add(MQ.compact, () => {
        q(".cta-card").forEach((card, i) => depthScroll(card, { rotateX: 24, rotateY: i % 2 ? -18 : 18, z: -200, exit: false }));
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section id="contact" ref={root} aria-labelledby="contact-title" className="relative overflow-hidden bg-ink-950 pb-24 pt-28 lg:pt-36">
      <span id="booking" className="absolute top-0" aria-hidden="true" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="cta-glow absolute left-1/2 top-[18%] h-[80vh] w-[80vh] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(124,58,237,.38),rgba(59,130,246,.18)_45%,transparent_70%)] blur-2xl" />
        <span className="cta-beam absolute left-0 right-0 top-0 h-px origin-center bg-gradient-to-r from-transparent via-volt-cyan to-transparent" />
      </div>

      <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
        <p className="im-eyebrow cta-reveal text-center">05 · Let&apos;s build something</p>
        <h2
          id="contact-title"
          className="mx-auto mt-6 max-w-5xl text-center font-display text-[clamp(2.6rem,7.5vw,6.5rem)] font-semibold leading-[0.95] tracking-[-0.045em] text-white"
        >
          {statement.split(" ").map((w, i, arr) => (
            <span key={i}>
              <span className="inline-block overflow-hidden pb-[0.08em] align-bottom">
                <span className={`cta-word inline-block ${i >= arr.length - 3 ? "im-gradient-text" : ""}`}>{w}</span>
              </span>{" "}
            </span>
          ))}
        </h2>
        <p className="cta-reveal mx-auto mt-6 max-w-2xl text-center text-lg text-slate-400">
          Tell me what you&apos;re building. I&apos;ll respond within 24 hours.
        </p>

        <div className="mt-16 grid gap-6 lg:grid-cols-[1fr_1.35fr]">
          {/* Direct actions */}
          <div className="cta-reveal flex flex-col gap-3">
            <a
              href={siteConfig.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="cta-card group flex items-center justify-between gap-4 rounded-3xl border border-white/10 bg-ink-900/70 p-6 hover:border-emerald-400/40"
            >
              <span className="flex items-center gap-4">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-emerald-500/15 text-emerald-300">
                  <BrandIcon name="WhatsApp" className="h-5 w-5" />
                </span>
                <span>
                  <span className="block font-medium text-white">Chat on WhatsApp</span>
                  <span className="block text-sm text-slate-400">The fastest way to reach me</span>
                </span>
              </span>
              <ArrowIcon direction="up-right" className="h-4 w-4 text-slate-500 group-hover:text-white" />
            </a>
            <a
              href={siteConfig.social.email}
              className="cta-card group flex items-center justify-between gap-4 rounded-3xl border border-white/10 bg-ink-900/70 p-6 hover:border-white/25"
            >
              <span className="flex items-center gap-4">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-volt/15 text-sky-300">
                  <MailIcon className="h-5 w-5" />
                </span>
                <span>
                  <span className="block font-medium text-white">Email</span>
                  <span className="block break-all text-sm text-slate-400">{siteConfig.email}</span>
                </span>
              </span>
              <ArrowIcon className="h-4 w-4 text-slate-500 group-hover:text-white" />
            </a>
            <a
              href={`tel:${siteConfig.phoneE164}`}
              className="cta-card group flex items-center justify-between gap-4 rounded-3xl border border-white/10 bg-ink-900/70 p-6 hover:border-white/25"
            >
              <span className="flex items-center gap-4">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-iris/15 text-violet-300">
                  <PhoneIcon className="h-5 w-5" />
                </span>
                <span>
                  <span className="block font-medium text-white">Call</span>
                  <span className="block text-sm text-slate-400">
                    {siteConfig.phoneE164} · {siteConfig.location}
                  </span>
                </span>
              </span>
              <ArrowIcon className="h-4 w-4 text-slate-500 group-hover:text-white" />
            </a>
          </div>

          {/* One form (merges the former Booking, Quiz and Contact forms). */}
          <div className="cta-reveal rounded-3xl border border-white/10 bg-ink-900/80 p-6 backdrop-blur sm:p-8">
            {status === "success" ? (
              <div className="flex min-h-[420px] flex-col items-center justify-center text-center" role="status">
                <span className="grid h-14 w-14 place-items-center rounded-full bg-emerald-500/15 text-2xl text-emerald-300">✓</span>
                <p className="mt-5 font-display text-2xl font-semibold text-white">Message received.</p>
                <p className="mt-2 text-slate-400">Thanks. I&apos;ll get back to you within 24 hours.</p>
                <button type="button" onClick={() => setStatus("idle")} className="mt-6 text-sm text-volt-soft hover:text-white">
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="flex flex-col gap-5">
                {/* Honeypot: hidden from people, filled in by form bots. */}
                <input type="text" name="botcheck" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

                <fieldset>
                  <legend className="im-eyebrow mb-3">I&apos;d like to</legend>
                  <div className="flex flex-wrap gap-2">
                    {intents.map((i) => (
                      <label
                        key={i.key}
                        className={`cursor-pointer rounded-full border px-4 py-2 text-sm has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-volt-soft ${
                          intent === i.key ? "border-white bg-white text-ink-950" : "border-white/10 text-slate-300 hover:border-white/30"
                        }`}
                      >
                        <input type="radio" name="intent" value={i.key} checked={intent === i.key} onChange={() => setIntent(i.key)} className="sr-only" />
                        {i.label}
                      </label>
                    ))}
                  </div>
                </fieldset>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1.5 block text-sm text-slate-300">Name *</span>
                    <input required name="name" autoComplete="name" value={form.name} onChange={set("name")} className={field} placeholder="Your name" />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-sm text-slate-300">Email *</span>
                    <input
                      required
                      type="email"
                      name="email"
                      autoComplete="email"
                      value={form.email}
                      onChange={set("email")}
                      className={field}
                      placeholder="you@company.com"
                    />
                  </label>
                </div>

                {intent === "project" && (
                  <div className="grid gap-4 sm:grid-cols-3">
                    <label className="block">
                      <span className="mb-1.5 block text-sm text-slate-300">Project type</span>
                      <select value={form.projectType} onChange={set("projectType")} className={field}>
                        <option value="">Select</option>
                        {projectTypes.map((t) => (
                          <option key={t}>{t}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-sm text-slate-300">Budget</span>
                      <select value={form.budget} onChange={set("budget")} className={field}>
                        <option value="">Select</option>
                        {budgetRanges.map((t) => (
                          <option key={t}>{t}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-sm text-slate-300">Timeline</span>
                      <select value={form.timeline} onChange={set("timeline")} className={field}>
                        <option value="">Select</option>
                        {timelines.map((t) => (
                          <option key={t}>{t}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                )}

                <label className="block">
                  <span className="mb-1.5 block text-sm text-slate-300">Phone (optional)</span>
                  <input type="tel" name="phone" autoComplete="tel" value={form.phone} onChange={set("phone")} className={field} placeholder="+234…" />
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-sm text-slate-300">{intent === "question" ? "Your question *" : "Tell me about it *"}</span>
                  <textarea
                    required
                    name="message"
                    rows={5}
                    value={form.message}
                    onChange={set("message")}
                    className={`${field} resize-none`}
                    placeholder={intent === "collaboration" ? "What do you have in mind?" : "Goals, current setup, what success looks like…"}
                  />
                </label>

                {status === "error" && (
                  <p role="alert" className="rounded-2xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                    Your message was not sent. Please email {siteConfig.email} or use WhatsApp.
                  </p>
                )}

                <div className="flex flex-col gap-3 sm:flex-row">
                  <button
                    type="submit"
                    disabled={status === "loading"}
                    className="group inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-iris to-volt px-6 py-4 text-sm font-semibold text-white shadow-[0_10px_40px_-10px_rgba(124,58,237,.8)] hover:brightness-110 disabled:opacity-60"
                  >
                    {status === "loading" ? "Sending…" : "Send message"}
                    <ArrowIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </button>
                  <a
                    href={whatsappHref()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-white/15 px-6 py-4 text-sm text-white hover:bg-white/5"
                  >
                    <BrandIcon name="WhatsApp" /> Send on WhatsApp instead
                  </a>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

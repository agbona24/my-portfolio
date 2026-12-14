"use client";

import { useEffect, useRef } from "react";
import { blogCaseStudy, hasLiveUrl, optimizedImage, projectTestimonial, type Project } from "./data";
import { ArrowIcon } from "./Icons";

export type CaseStudyItem = {
  project: Project;
  name?: string;
  category: string;
  engineered?: string[];
};

/** "View case study": an in-page panel built only from the project's existing data. */
export default function CaseStudy({ item, onClose }: { item: CaseStudyItem | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (item && !d.open) d.showModal();
    if (!item && d.open) d.close();
  }, [item]);

  const p = item?.project;
  const quote = p ? projectTestimonial[p.title] : undefined;
  const img = optimizedImage(p?.image);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="case-title"
      className="m-auto max-h-[92svh] w-[min(1040px,94vw)] overflow-hidden rounded-3xl border border-white/10 bg-ink-900 p-0 text-slate-200 shadow-2xl backdrop:bg-ink-950/80 backdrop:backdrop-blur-sm"
    >
      {p && item && (
        <div className="immersive max-h-[92svh] overflow-y-auto">
          {img ? (
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-ink-800 sm:aspect-[16/8]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img} alt={`${p.title} screenshot`} className="h-full w-full object-cover object-top" />
              <div className="absolute inset-0 bg-gradient-to-t from-ink-900 via-transparent" />
            </div>
          ) : (
            <div className="h-24 bg-gradient-to-r from-iris/30 to-volt/20" />
          )}
          <div className="grid gap-10 p-6 sm:p-10 md:grid-cols-[1.4fr_1fr]">
            <div>
              <p className="im-eyebrow">{item.category}</p>
              <h3 id="case-title" className="mt-3 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                {item.name ?? p.title}
              </h3>
              <p className="mt-5 text-base leading-relaxed text-slate-300">{p.description}</p>
              {item.engineered && (
                <>
                  <h4 className="im-eyebrow mt-8">What was engineered</h4>
                  <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                    {item.engineered.map((e) => (
                      <li key={e} className="flex items-start gap-2 text-sm text-slate-200">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-volt-cyan" />
                        {e}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {quote && (
                <figure className="mt-8 border-l-2 border-iris-soft/60 pl-5">
                  <blockquote className="text-base italic leading-relaxed text-slate-200">&ldquo;{quote.content}&rdquo;</blockquote>
                  <figcaption className="mt-3 text-sm text-slate-400">
                    {quote.name}, {quote.role}
                  </figcaption>
                </figure>
              )}
            </div>
            <div className="flex flex-col gap-6">
              <div>
                <h4 className="im-eyebrow">Stack</h4>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {p.tags.map((t) => (
                    <li key={t} className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-300">
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-auto flex flex-wrap gap-3">
                {blogCaseStudy[p.title] && (
                  <a
                    href={blogCaseStudy[p.title]}
                    className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-iris to-volt px-5 py-3 text-sm font-medium text-white hover:brightness-110"
                  >
                    Read the full case study <ArrowIcon />
                  </a>
                )}
                {hasLiveUrl(p.liveUrl) && (
                  <a
                    href={p.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-medium text-ink-950 hover:bg-violet-100"
                  >
                    Visit live site <ArrowIcon direction="up-right" />
                  </a>
                )}
                <a
                  href="#contact"
                  onClick={onClose}
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-3 text-sm text-white hover:bg-white/5"
                >
                  Build something similar
                </a>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-ink-950/70 text-white backdrop-blur hover:bg-ink-950"
            aria-label="Close case study"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
      )}
    </dialog>
  );
}

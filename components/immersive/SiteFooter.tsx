import { siteConfig } from "@/config/site";
import { experiences } from "./data";
import { BrandIcon, type Brand } from "./Icons";

const socials: { name: Brand; label: string; url: string }[] = [
  { name: "GitHub", label: "GitHub", url: siteConfig.social.github },
  { name: "LinkedIn", label: "LinkedIn", url: siteConfig.social.linkedin },
  { name: "X", label: "X (Twitter)", url: siteConfig.social.twitter },
  { name: "Instagram", label: "Instagram", url: siteConfig.social.instagram },
  { name: "Facebook", label: "Facebook", url: siteConfig.social.facebook },
];

// Former footer "Services" list.
const services = ["Web Development", "E-commerce", "Digital Marketing", "Sales Funnels", "SEO & Analytics", "IT Consulting"];

export default function SiteFooter() {
  return (
    <footer className="relative border-t border-white/5 bg-ink-950 px-5 pb-10 pt-16 sm:px-8">
      <div className="mx-auto grid max-w-7xl gap-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <p className="font-display text-2xl font-semibold tracking-tight text-white">Azeez Agbona</p>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-400">
            Technology entrepreneur, software engineer and AI systems architect based in {siteConfig.location}, working with companies in{" "}
            {siteConfig.countriesServed.join(", ")}.
          </p>
          <ul className="mt-6 flex gap-2" aria-label="Social profiles">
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
        <nav aria-label="Footer">
          <h2 className="im-eyebrow">Explore</h2>
          <ul className="mt-4 flex flex-col gap-2.5 text-sm">
            {experiences.map((e) => (
              <li key={e.id}>
                <a href={`#${e.id}`} className="text-slate-300 hover:text-white">
                  {e.label}
                </a>
              </li>
            ))}
            <li>
              <a href="/blog" className="text-slate-300 hover:text-white">
                Blog
              </a>
            </li>
          </ul>
        </nav>
        <div>
          <h2 className="im-eyebrow">Services</h2>
          <ul className="mt-4 flex flex-col gap-2.5 text-sm text-slate-300">
            {services.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      </div>
      <div className="mx-auto mt-14 flex max-w-7xl flex-col justify-between gap-3 border-t border-white/5 pt-6 text-xs text-slate-500 sm:flex-row">
        <p>
          © {new Date().getFullYear()} {siteConfig.name}. All rights reserved.
        </p>
        <p>
          <a href={siteConfig.social.email} className="hover:text-white">
            {siteConfig.email}
          </a>
        </p>
      </div>
    </footer>
  );
}

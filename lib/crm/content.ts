// Article markdown <-> structured sections. Markdown is the editing format:
//   ## Heading      -> new section
//   - item          -> bullet
//   blank-line-separated text -> paragraphs

export interface Section {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}
export interface Faq {
  question: string;
  answer: string;
}

export function sectionsToMarkdown(sections: Section[]): string {
  return sections
    .map((s) => [`## ${s.heading}`, ...s.paragraphs, ...(s.bullets?.length ? [s.bullets.map((b) => `- ${b}`).join("\n")] : [])].join("\n\n"))
    .join("\n\n");
}

export function markdownToSections(md: string): Section[] {
  const sections: Section[] = [];
  let cur: Section | null = null;
  for (const block of md.replace(/\r/g, "").split(/\n{2,}/)) {
    const text = block.trim();
    if (!text) continue;
    if (text.startsWith("## ")) {
      const [head, ...rest] = text.split("\n");
      cur = { heading: head.slice(3).trim(), paragraphs: [] };
      sections.push(cur);
      if (rest.length) cur.paragraphs.push(rest.join(" ").trim());
      continue;
    }
    if (!cur) {
      cur = { heading: "Overview", paragraphs: [] };
      sections.push(cur);
    }
    const lines = text.split("\n");
    if (lines.every((l) => /^\s*[-*] /.test(l))) {
      cur.bullets = [...(cur.bullets ?? []), ...lines.map((l) => l.replace(/^\s*[-*] /, "").trim())];
    } else {
      cur.paragraphs.push(lines.join(" ").trim());
    }
  }
  return sections;
}

export function wordCount(md: string) {
  return md.replace(/[#*\-\[\]()]/g, " ").split(/\s+/).filter(Boolean).length;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** Links written as [text](url) become anchors; everything else is escaped. */
const inline = (s: string) => esc(s).replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/[^)\s]*)\)/g, '<a href="$2">$1</a>');

export function sectionsToHtml(sections: Section[], faqs: Faq[] = []): string {
  const body = sections
    .map(
      (s) =>
        `<h2>${esc(s.heading)}</h2>\n${s.paragraphs.map((p) => `<p>${inline(p)}</p>`).join("\n")}${
          s.bullets?.length ? `\n<ul>${s.bullets.map((b) => `<li>${inline(b)}</li>`).join("")}</ul>` : ""
        }`,
    )
    .join("\n");
  const faq = faqs.length
    ? `\n<h2>Frequently asked questions</h2>\n${faqs.map((f) => `<h3>${esc(f.question)}</h3>\n<p>${inline(f.answer)}</p>`).join("\n")}`
    : "";
  return body + faq;
}

export function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .split("-")
    .slice(0, 9) // the SEO check allows at most 10 words
    .join("-")
    .slice(0, 80)
    .replace(/-[^-]*$/, (tail, off, str) => (str.length >= 80 ? "" : tail)) // never end on a cut-off word
    .replace(/-$/, "");
}

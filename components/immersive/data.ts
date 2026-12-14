// Everything the homepage shows is derived from config/site.ts or carried over
// verbatim from the sections it replaced. Nothing here is new claims.
import { siteConfig } from "@/config/site";

export type Project = (typeof siteConfig.projects)[number] & { category?: string; type?: string };
export type Testimonial = (typeof siteConfig.testimonials)[number];

/** Compressed copy written by scripts/optimize-project-images.py. */
export function optimizedImage(src: string | undefined, size: "lg" | "sm" = "lg") {
  if (!src) return undefined;
  const stem = src.replace(/^\/project\//, "").replace(/\.png$/, "");
  return `/project/optimized/${stem}${size === "sm" ? "-sm" : ""}.webp`;
}

export const hasLiveUrl = (url?: string) => !!url && url !== "#";

const byTitle = (title: string) => {
  const p = siteConfig.projects.find((x) => x.title === title);
  if (!p) throw new Error(`Unknown project: ${title}`);
  return p as Project;
};

const quoteFrom = (company: string) => siteConfig.testimonials.find((t) => t.company === company);

/** Testimonial shown with a project's case panel, matched by client. */
export const projectTestimonial: Record<string, Testimonial | undefined> = {
  "Cliqpos - SaaS POS System": undefined,
  "Immovables Group": quoteFrom("Immovables Group"),
  "Lagos Chamber of Commerce": quoteFrom("LACIAC"),
  "Exclusive Smile Nigeria": quoteFrom("Exclusive Smile Nigeria"),
  "Majestic Services UK": quoteFrom("Majestic Services"),
  "R3 Consulting Ltd": quoteFrom("R3 Consulting Ltd"),
  "Access Best Empowerment Hub": quoteFrom("Access Best Empowerment Hub"),
  "Alajo - Savings Platform": quoteFrom("Alajo.ng"),
};

// The five experiences, in page order (drive the nav, rail and footer).
export const experiences = [
  { id: "intro", index: "01", label: "Introduction" },
  { id: "work", index: "02", label: "Work" },
  { id: "impact", index: "03", label: "Impact" },
  { id: "expertise", index: "04", label: "Expertise" },
  { id: "contact", index: "05", label: "Let's build" },
];

/** Full write-ups that already exist on the blog (content/blog/posts/case-study-*.ts). */
export const blogCaseStudy: Record<string, string> = {
  "Cascadia Holdings": "/blog/case-study-cascadia-holdings",
  "HR Onboarding Automation": "/blog/case-study-hr-onboarding-automation",
  "Lead Qualification AI Bot": "/blog/case-study-lead-qualification-ai-bot",
  "Royal Quran Competition": "/blog/case-study-royal-quran-competition",
  "School Management System": "/blog/case-study-school-management-system",
  "Suap.ng - Crypto Trading": "/blog/case-study-suap-ng-crypto-trading",
};

// ---------------------------------------------------------------- Introduction

export const roles = ["Technology Entrepreneur", "Software Engineer", "AI Systems Architect"];

export const positioning =
  "I engineer intelligent systems, build digital products and deploy AI that moves businesses forward.";

export const supporting =
  "I build intelligent software, deploy AI employees and engineer digital products that solve real business problems.";

const num = (s: string) => parseInt(s, 10);

export const indicators = [
  { value: num(siteConfig.stats.yearsExperience), suffix: "+", label: "Years building software" },
  { value: num(siteConfig.stats.projectsCompleted), suffix: "+", label: "Projects delivered" },
  { value: num(siteConfig.stats.happyClients), suffix: "+", label: "Clients served" },
  { value: num(siteConfig.stats.technologies), suffix: "+", label: "Technologies in production" },
  { value: siteConfig.products.length, suffix: "", label: "Products in operation" },
  { value: siteConfig.countriesServed.length, suffix: "", label: "Countries served" },
];

// Former "Companies I've Worked With" strip.
export const clients = [
  { name: "Exclusive Smile Nigeria", industry: "Healthcare" },
  { name: "R3 Consulting Ltd", industry: "Consulting" },
  { name: "LACIAC", industry: "Commerce" },
  { name: "Immovables Group", industry: "Real Estate" },
  { name: "Cliqpos", industry: "SaaS" },
  { name: "Phoenix Derma Lagos", industry: "Healthcare" },
  { name: "Cascadia Holdings", industry: "Investment" },
  { name: "New Telegraph", industry: "Media" },
  { name: "Harzotech", industry: "IT Services" },
  { name: "Majestic Services UK", industry: "Services" },
];

// ---------------------------------------------------------------- The Work

export type Featured = {
  project: Project;
  name: string;
  category: string;
  /** What was engineered, taken from the project's own description. */
  engineered: string[];
};

export const featured: Featured[] = [
  {
    project: byTitle("Cliqpos - SaaS POS System"),
    name: "CliqPOS",
    category: "SaaS product",
    engineered: ["Cloud point-of-sale", "Real-time inventory", "Sales tracking", "Multi-location support"],
  },
  {
    project: byTitle("Immovables Group"),
    name: "Immovables Group",
    category: "Enterprise platform",
    engineered: ["Full-stack real estate platform", "Property listings", "Virtual tours", "Integrated CRM"],
  },
  {
    project: byTitle("Exclusive Smile Nigeria"),
    name: "Exclusive Smile Nigeria",
    category: "Sales funnel and automation",
    engineered: ["Appointment booking", "Patient records", "Sales funnel system", "Marketing automation and lead nurturing"],
  },
  {
    project: byTitle("Lagos Chamber of Commerce"),
    name: "LACIAC",
    category: "Membership portal",
    engineered: ["Membership portal", "Arbitration platform", "Custom WordPress development"],
  },
];

export const projectCategories = [
  "SaaS & Platforms",
  "AI & Automation",
  "Enterprise & Corporate",
  "Fintech",
  "Healthcare",
  "Real Estate",
  "Education",
  "Commerce & Media",
] as const;
export type ProjectCategory = (typeof projectCategories)[number];

const categoryOf: Record<string, ProjectCategory> = {
  "Restopro - Restaurant Management": "SaaS & Platforms",
  "Cliqpos - SaaS POS System": "SaaS & Platforms",
  "Multi-Tenancy SaaS Platform": "SaaS & Platforms",
  "Growth Vault": "SaaS & Platforms",
  "Hotel Management System": "SaaS & Platforms",
  "School Management System": "SaaS & Platforms",
  "Dental Clinic AI Support Agent": "AI & Automation",
  "Political Campaign AI Agent": "AI & Automation",
  "E-commerce Order Automation": "AI & Automation",
  "HR Onboarding Automation": "AI & Automation",
  "Lead Qualification AI Bot": "AI & Automation",
  "Alajo - Savings Platform": "Fintech",
  "Suap.ng - Crypto Trading": "Fintech",
  "Crypto Trading App": "Fintech",
  "Yuan Bridge - Naira to Yuan Flow": "Fintech",
  "Polygrace Home Healthcare": "Healthcare",
  "Exclusive Smile Nigeria": "Healthcare",
  "Phoenix Derma Lagos": "Healthcare",
  "Immovables Realty": "Real Estate",
  "Immovables Group": "Real Estate",
  "Evolution Vocational Tutors": "Education",
  "Tashico ICT Institute": "Education",
  "Access Best Empowerment Hub": "Education",
  "The Pen Muslim Montessori School": "Education",
  "Royal Quran Competition": "Education",
  "First Giwa Feeds & Agro Tech Ltd": "Commerce & Media",
  "Suko Paint": "Commerce & Media",
  "Majestic Services UK": "Commerce & Media",
  "Brand Tune": "Commerce & Media",
  "Business Revival Webinar": "Commerce & Media",
  "New Telegraph Newspaper": "Commerce & Media",
};

export const allProjects = (siteConfig.projects as Project[]).map((p) => ({
  ...p,
  group: categoryOf[p.title] ?? ("Enterprise & Corporate" as ProjectCategory),
}));
export type CatalogProject = (typeof allProjects)[number];

// ---------------------------------------------------------------- Impact

export const impactIntro = {
  title: "Systems That Drive Real Growth",
  lead: "A decade of building revenue-generating digital infrastructure for companies that compete to win.",
  brands:
    "Brands like New Telegraph, Immovables Group, LACIAC, and Exclusive Smile Dental Clinic have seen measurable increases in leads, conversions, and operational efficiency through the systems I've built.",
};

export type ImpactTheme = {
  key: "build" | "automate" | "scale";
  word: string;
  tagline: string;
  description: string;
  capabilities: string[];
  projects: Project[];
  products?: { name: string; description: string; url: string }[];
  quotes: Testimonial[];
};

const productByName = (n: string) => siteConfig.products.find((p) => p.name === n)!;

export const impactThemes: ImpactTheme[] = [
  {
    key: "build",
    word: "Build",
    tagline: "Custom software, SaaS products and enterprise systems.",
    description:
      "High-performance websites and web applications built to convert traffic into revenue. From strategic landing pages to full-scale SaaS platforms, every build is architected around your business goals — not just aesthetics.",
    capabilities: ["React & Next.js", "Laravel & PHP", "WordPress", "E-commerce", "API Development"],
    projects: [
      byTitle("Cliqpos - SaaS POS System"),
      byTitle("Restopro - Restaurant Management"),
      byTitle("Alajo - Savings Platform"),
      byTitle("Multi-Tenancy SaaS Platform"),
    ],
    quotes: [quoteFrom("Alajo.ng")!],
  },
  {
    key: "automate",
    word: "Automate",
    tagline: "AI agents, intelligent workflows and business automation.",
    description:
      "End-to-end automation that removes bottlenecks and scales your operations without scaling headcount. Custom AI agents, multi-step workflow automation, and smart integrations that compound efficiency month over month.",
    capabilities: ["n8n & Make", "Zapier", "OpenAI Integration", "Custom AI Agents", "Workflow Optimization"],
    projects: [
      byTitle("Dental Clinic AI Support Agent"),
      byTitle("Lead Qualification AI Bot"),
      byTitle("HR Onboarding Automation"),
      byTitle("E-commerce Order Automation"),
      byTitle("Political Campaign AI Agent"),
    ],
    products: [productByName("Dental AI Hub"), productByName("RUNVAX")],
    quotes: [],
  },
  {
    key: "scale",
    word: "Scale",
    tagline: "Systems that help businesses improve operations and grow.",
    description:
      "Full-stack sales funnel ecosystems and data-engineered SEO that compound over time. CRM integration, behavioural email sequences, technical SEO and AEO positioning that put your business in front of the right audience.",
    capabilities: ["Technical SEO", "AI Engine Optimization", "CRM Integration", "Email Automation", "Conversion Optimization"],
    projects: [
      byTitle("Exclusive Smile Nigeria"),
      byTitle("Phoenix Derma Lagos"),
      byTitle("Majestic Services UK"),
      byTitle("R3 Consulting Ltd"),
    ],
    quotes: [quoteFrom("Exclusive Smile Nigeria")!, quoteFrom("Majestic Services")!],
  },
];

// ---------------------------------------------------------------- Engineering world

const s = siteConfig.skills;

export const disciplines = [
  {
    key: "ai",
    title: "AI and Agentic Systems",
    summary: "AI agents and machine-learning workflows that take on real business tasks.",
    tools: ["OpenAI API", "Custom AI Agents", ...s.dataScience.filter((x) => /Machine|Deep|AI Workflow/.test(x)), "AI Engine Optimization (AEO)"],
    examples: ["Dental AI Hub", "Dental Clinic AI Support Agent", "Lead Qualification AI Bot"],
  },
  {
    key: "backend",
    title: "Backend and Enterprise Engineering",
    summary: "APIs, databases and business systems that hold the operation together.",
    tools: [...s.backend, "CRM Systems", "ERP Systems", "Software Development"],
    examples: ["Immovables Group", "Restopro", "Multi-Tenancy SaaS Platform"],
  },
  {
    key: "frontend",
    title: "Frontend and Product Engineering",
    summary: "Fast, conversion-focused interfaces for products and brands.",
    tools: [...s.frontend.slice(0, 7), "TypeScript", "Framer Motion", ...s.frontend.slice(7)],
    examples: ["CliqPOS", "Yuan Bridge", "Immovables Realty"],
  },
  {
    key: "cloud",
    title: "Cloud and Infrastructure",
    summary: "Hosting, caching and search that keep products fast and available.",
    tools: ["AWS / Vercel", "Redis", "Elasticsearch", "Technical Support", "IT Support"],
    examples: ["CliqPOS", "Multi-Tenancy SaaS Platform"],
  },
  {
    key: "saas",
    title: "SaaS and Business Automation",
    summary: "Automation platforms, funnels and growth tooling that run the business side.",
    tools: [
      "n8n",
      "Make (Integromat)",
      "Zapier",
      "Stripe",
      "Sales Funnel Systems",
      ...s.tools,
      "Digital Marketing Strategies",
      "Data Analysis",
      "Big Data Analytics",
    ],
    examples: ["RUNVAX", "Exclusive Smile Nigeria", "Phoenix Derma Lagos"],
  },
];

// Former "How I Work" steps, renamed to the new five-stage process.
export const processSteps = [
  { title: "Discover", description: "Understanding your business goals, target audience, and project requirements through in-depth consultation." },
  { title: "Architect", description: "Planning the architecture, wireframes and prototypes that align with your brand and user expectations." },
  { title: "Engineer", description: "Building robust, scalable solutions using modern technologies and industry best practices." },
  { title: "Deploy", description: "Launching your project with thorough testing, optimization, and seamless production deployment." },
  { title: "Improve", description: "Providing ongoing maintenance, updates, and technical support to ensure long-term success." },
];

export const background = {
  education: [
    { title: "Higher National Diploma (HND) in Computer Science", place: "Moshood Abiola Polytechnic, Abeokuta" },
    { title: "Aspiring Entrepreneur Program", place: "Fate Foundation Business School, Lagos, Nigeria" },
  ],
  certifications: [
    "HP Certified Sales Specialist",
    "Letter of Excellence - Lagos State Chamber of Commerce & International Arbitration Centre",
  ],
  professional: s.professional,
};

// ---------------------------------------------------------------- Contact

export const projectTypes = [
  "Website Development",
  "E-commerce Platform",
  "Mobile Application",
  "Sales Funnel System",
  "SEO & Digital Marketing",
  "Custom Software",
  "IT Consulting",
  "Other",
];
export const budgetRanges = ["Under $1,000", "$1,000 - $5,000", "$5,000 - $10,000", "$10,000 - $25,000", "Above $25,000", "Not Sure Yet"];
export const timelines = ["ASAP (Within 2 weeks)", "1-2 Months", "2-3 Months", "3-6 Months", "Flexible"];

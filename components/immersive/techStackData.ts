// Moved from the former TechStackMatcher section; content unchanged.

export type ProjectType = {
  id: string;
  name: string;
  icon: string;
  description: string;
};

export type TechStack = {
  category: string;
  technologies: { name: string; icon: string; reason: string }[];
};

export const projectTypes: ProjectType[] = [
  { id: "ecommerce", name: "E-commerce Store", icon: "🛒", description: "Online store with products, payments, and orders" },
  { id: "saas", name: "SaaS Platform", icon: "☁️", description: "Subscription-based software application" },
  { id: "corporate", name: "Corporate Website", icon: "🏢", description: "Professional business website" },
  { id: "portfolio", name: "Portfolio / Blog", icon: "📝", description: "Personal or creative showcase" },
  { id: "marketplace", name: "Marketplace", icon: "🏪", description: "Multi-vendor platform" },
  { id: "crm", name: "CRM / Dashboard", icon: "📊", description: "Business management system" },
  { id: "mobile", name: "Mobile App", icon: "📱", description: "iOS / Android application" },
  { id: "automation", name: "Automation System", icon: "⚡", description: "Workflow automation & AI agents" },
];

export const techRecommendations: Record<string, TechStack[]> = {
  ecommerce: [
    {
      category: "Frontend",
      technologies: [
        { name: "Next.js", icon: "▲", reason: "SEO-friendly, fast page loads" },
        { name: "React", icon: "⚛️", reason: "Dynamic product pages & cart" },
        { name: "Tailwind CSS", icon: "🎨", reason: "Rapid UI development" },
      ],
    },
    {
      category: "Backend",
      technologies: [
        { name: "Laravel", icon: "🔷", reason: "Robust e-commerce features" },
        { name: "MySQL", icon: "🗄️", reason: "Reliable product database" },
        { name: "Stripe API", icon: "💳", reason: "Secure payment processing" },
      ],
    },
    {
      category: "Tools",
      technologies: [
        { name: "n8n", icon: "⚡", reason: "Order automation workflows" },
        { name: "Mailchimp", icon: "📧", reason: "Email marketing" },
      ],
    },
  ],
  saas: [
    {
      category: "Frontend",
      technologies: [
        { name: "Next.js", icon: "▲", reason: "Full-stack React framework" },
        { name: "TypeScript", icon: "📘", reason: "Type-safe, scalable code" },
        { name: "Tailwind CSS", icon: "🎨", reason: "Consistent design system" },
      ],
    },
    {
      category: "Backend",
      technologies: [
        { name: "Laravel", icon: "🔷", reason: "Multi-tenancy support" },
        { name: "MySQL", icon: "🗄️", reason: "Scalable database" },
        { name: "Redis", icon: "🔴", reason: "Caching & sessions" },
      ],
    },
    {
      category: "Infrastructure",
      technologies: [
        { name: "AWS / Vercel", icon: "☁️", reason: "Scalable hosting" },
        { name: "Stripe", icon: "💳", reason: "Subscription billing" },
      ],
    },
  ],
  corporate: [
    {
      category: "Frontend",
      technologies: [
        { name: "Next.js", icon: "▲", reason: "SEO optimized" },
        { name: "Tailwind CSS", icon: "🎨", reason: "Professional design" },
        { name: "Framer Motion", icon: "✨", reason: "Smooth animations" },
      ],
    },
    {
      category: "CMS",
      technologies: [
        { name: "WordPress", icon: "📝", reason: "Easy content management" },
        { name: "Sanity CMS", icon: "📄", reason: "Headless flexibility" },
      ],
    },
    {
      category: "SEO & Analytics",
      technologies: [
        { name: "Google Analytics", icon: "📊", reason: "Traffic insights" },
        { name: "SEMrush", icon: "🔍", reason: "SEO optimization" },
      ],
    },
  ],
  portfolio: [
    {
      category: "Frontend",
      technologies: [
        { name: "Next.js", icon: "▲", reason: "Fast, SEO-friendly" },
        { name: "React", icon: "⚛️", reason: "Interactive components" },
        { name: "Tailwind CSS", icon: "🎨", reason: "Beautiful styling" },
      ],
    },
    {
      category: "Hosting",
      technologies: [
        { name: "Vercel", icon: "▲", reason: "Free, fast deployment" },
        { name: "Sanity / MDX", icon: "📄", reason: "Blog content" },
      ],
    },
  ],
  marketplace: [
    {
      category: "Frontend",
      technologies: [
        { name: "Next.js", icon: "▲", reason: "SEO for product listings" },
        { name: "React", icon: "⚛️", reason: "Complex UI interactions" },
        { name: "TypeScript", icon: "📘", reason: "Type safety" },
      ],
    },
    {
      category: "Backend",
      technologies: [
        { name: "Laravel", icon: "🔷", reason: "Multi-vendor logic" },
        { name: "MySQL", icon: "🗄️", reason: "Relational data" },
        { name: "Elasticsearch", icon: "🔍", reason: "Product search" },
      ],
    },
    {
      category: "Payments",
      technologies: [
        { name: "Stripe Connect", icon: "💳", reason: "Split payments" },
        { name: "Paystack", icon: "💰", reason: "African payments" },
      ],
    },
  ],
  crm: [
    {
      category: "Frontend",
      technologies: [
        { name: "React", icon: "⚛️", reason: "Dashboard components" },
        { name: "Tailwind CSS", icon: "🎨", reason: "Admin UI" },
        { name: "Chart.js", icon: "📈", reason: "Data visualization" },
      ],
    },
    {
      category: "Backend",
      technologies: [
        { name: "Laravel", icon: "🔷", reason: "API & business logic" },
        { name: "MySQL", icon: "🗄️", reason: "Data storage" },
        { name: "Redis", icon: "🔴", reason: "Real-time updates" },
      ],
    },
    {
      category: "Automation",
      technologies: [
        { name: "n8n", icon: "⚡", reason: "Workflow automation" },
        { name: "SendPulse", icon: "📧", reason: "Email campaigns" },
      ],
    },
  ],
  mobile: [
    {
      category: "Framework",
      technologies: [
        { name: "React Native", icon: "📱", reason: "Cross-platform" },
        { name: "Expo", icon: "⚡", reason: "Rapid development" },
        { name: "TypeScript", icon: "📘", reason: "Type safety" },
      ],
    },
    {
      category: "Backend",
      technologies: [
        { name: "Node.js", icon: "🟢", reason: "Real-time APIs" },
        { name: "Firebase", icon: "🔥", reason: "Auth & push notifications" },
        { name: "PostgreSQL", icon: "🐘", reason: "Scalable database" },
      ],
    },
  ],
  automation: [
    {
      category: "Automation Platforms",
      technologies: [
        { name: "n8n", icon: "⚡", reason: "Self-hosted, powerful" },
        { name: "Make (Integromat)", icon: "🔄", reason: "Visual workflows" },
        { name: "Zapier", icon: "⚡", reason: "Quick integrations" },
      ],
    },
    {
      category: "AI & APIs",
      technologies: [
        { name: "OpenAI API", icon: "🤖", reason: "AI agent capabilities" },
        { name: "Anthropic Claude", icon: "🧠", reason: "Advanced reasoning" },
        { name: "Custom APIs", icon: "🔗", reason: "Business integrations" },
      ],
    },
    {
      category: "Data & Storage",
      technologies: [
        { name: "Airtable", icon: "📊", reason: "Flexible database" },
        { name: "Google Sheets", icon: "📗", reason: "Simple data" },
        { name: "PostgreSQL", icon: "🐘", reason: "Complex queries" },
      ],
    },
  ],
};

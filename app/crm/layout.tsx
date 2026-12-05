import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { absolute: "AI Visibility Command Centre" },
  robots: { index: false, follow: false },
};

export default function CrmRoot({ children }: { children: React.ReactNode }) {
  // Own light surface regardless of the public site's dark mode.
  return <div className="crm min-h-screen bg-white font-sans text-slate-900 antialiased [color-scheme:light]">{children}</div>;
}

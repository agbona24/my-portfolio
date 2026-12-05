"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const NAV = [
  { href: "/crm", label: "Command Centre", icon: "◎" },
  { href: "/crm/agents", label: "Agent Control", icon: "⚙" },
  { href: "/crm/content", label: "Content Studio", icon: "✎" },
  { href: "/crm/topics", label: "Topic Intelligence", icon: "✦" },
  { href: "/crm/websites", label: "Websites", icon: "◫" },
  { href: "/crm/audit", label: "SEO Audit", icon: "✓" },
  { href: "/crm/keywords", label: "Keywords", icon: "#" },
  { href: "/crm/leads", label: "Leads", icon: "↗" },
  { href: "/crm/reports", label: "Reports", icon: "▤" },
  { href: "/crm/knowledge", label: "Knowledge Base", icon: "◈" },
  { href: "/crm/integrations", label: "Integrations", icon: "⇄" },
  { href: "/crm/settings", label: "Settings", icon: "☰" },
];

export default function Sidebar({ user, agentState }: { user: { name: string; role: string }; agentState: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/crm" ? path === "/crm" : path.startsWith(href));
  const dot = agentState === "running" ? "bg-emerald-500" : agentState === "paused" ? "bg-amber-500" : "bg-slate-400";
  return (
    <>
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-violet-100 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
        <span className="font-semibold text-slate-900">Visibility Engine</span>
        <button onClick={() => setOpen((o) => !o)} className="rounded-md border border-violet-100 px-2 py-1 text-sm text-slate-600" aria-label="Menu">
          ☰
        </button>
      </div>
      <aside
        className={`${open ? "block" : "hidden"} fixed inset-y-0 left-0 z-40 w-64 border-r border-violet-100 bg-[#fbfaff] lg:block`}
        onClick={() => setOpen(false)}
      >
        <div className="flex h-full flex-col">
          <div className="px-5 pb-4 pt-6">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-violet-600">AI Visibility</div>
            <div className="text-lg font-semibold text-slate-900">Command Centre</div>
            <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-violet-100 bg-white px-2.5 py-1 text-xs text-slate-600">
              <span className={`h-2 w-2 rounded-full ${dot} ${agentState === "running" ? "animate-pulse" : ""}`} />
              Agent {agentState}
            </div>
          </div>
          <nav className="flex-1 space-y-0.5 overflow-y-auto px-3">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${
                  active(n.href) ? "bg-violet-100/70 font-medium text-violet-800" : "text-slate-600 hover:bg-violet-50 hover:text-violet-700"
                }`}
              >
                <span className="w-4 text-center text-violet-500" aria-hidden>
                  {n.icon}
                </span>
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="border-t border-violet-100 px-5 py-4 text-xs text-slate-500">
            <div className="font-medium text-slate-700">{user.name}</div>
            <div className="mb-2">{user.role.toLowerCase()}</div>
            <form action="/crm/logout" method="post">
              <button className="text-violet-700 hover:underline">Sign out</button>
            </form>
          </div>
        </div>
      </aside>
    </>
  );
}

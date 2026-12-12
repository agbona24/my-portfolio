"use client";

import { useEffect } from "react";

/** Remembers the visitor's first landing page, referrer and UTM tags for lead attribution. */
export default function LandingTracker() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem("crm_touch") || location.pathname.startsWith("/crm")) return;
      const params = new URLSearchParams(location.search);
      const utm: Record<string, string> = {};
      for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"]) {
        const v = params.get(k);
        if (v) utm[k] = v.slice(0, 200);
      }
      sessionStorage.setItem("crm_touch", JSON.stringify({ landingPage: location.origin + location.pathname, referrer: document.referrer || undefined, utm }));
    } catch {}
  }, []);
  return null;
}

/** Fire-and-forget: report an enquiry to the command centre. Never blocks the form. */
export function reportLead(data: { name?: string; email?: string; message?: string; type?: string; botcheck?: string }) {
  try {
    const touch = JSON.parse(sessionStorage.getItem("crm_touch") ?? "{}");
    fetch("/api/crm/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({ domain: location.hostname, type: "contact", ...data, ...touch, utm: touch.utm && Object.keys(touch.utm).length ? touch.utm : undefined }),
    }).catch(() => {});
  } catch {}
}

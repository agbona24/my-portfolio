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

/** Send an enquiry to the command centre. Resolves true only once it has been accepted. */
export async function submitLead(data: { name?: string; email?: string; message?: string; type?: string; botcheck?: string }) {
  let touch: { utm?: Record<string, string> } = {};
  try {
    touch = JSON.parse(sessionStorage.getItem("crm_touch") ?? "{}");
  } catch {}
  try {
    const res = await fetch("/api/crm/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ domain: location.hostname, type: "contact", ...data, ...touch, utm: touch.utm && Object.keys(touch.utm).length ? touch.utm : undefined }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

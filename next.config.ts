import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export was removed so /crm (the AI Visibility command centre) and /api/crm can run
  // server-side. Public pages are still prerendered as static HTML at build time.
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["@prisma/client"],
};

export default nextConfig;

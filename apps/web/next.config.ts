import type { NextConfig } from "next";

if (!process.env.API_URL) {
  throw new Error("API_URL is not set. Add it to apps/web/.env.local");
}

// /api/* is proxied by proxy.ts (it must add a header, which rewrites() cannot do).
const nextConfig: NextConfig = {
  agentRules: false,
};

export default nextConfig;

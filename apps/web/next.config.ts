import type { NextConfig } from "next";

const apiUrl = process.env.API_URL;

if (!apiUrl) {
  throw new Error("API_URL is not set. Add it to apps/web/.env.local");
}

const nextConfig: NextConfig = {
  agentRules: false,
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }];
  },
};

export default nextConfig;

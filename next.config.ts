import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // CLAUDE.md holds this project's AI instructions, so Next.js must not add its own AGENTS.md.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

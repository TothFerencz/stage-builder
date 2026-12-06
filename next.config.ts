import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fully client-side app: static export (out/ folder), runs on any static host.
  output: "export",
  // the floating dev badge covered the stage view's work light button
  devIndicators: false,
  // no AGENTS.md / CLAUDE.md written into the project by `next dev`
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    // the dev cache grew .next to ~300 MB; a cold `next dev` start is only a few seconds slower
    turbopackFileSystemCacheForDev: false,
    // the export is built from scratch each time: a build cache would only take disk space
    turbopackFileSystemCacheForBuild: false,
    // dev source maps were ~half of .next (keeps the project under 450 MB)
    turbopackSourceMaps: false,
    turbopackInputSourceMaps: false,
    serverSourceMaps: false,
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

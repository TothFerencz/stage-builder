import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fully client-side app: static export (out/ folder), runs on any static host.
  output: "export",
  // the floating dev badge covered the stage view's work light button
  devIndicators: false,
  experimental: {
    // the dev cache grew .next to ~300 MB; a cold `next dev` start is only a few seconds slower
    turbopackFileSystemCacheForDev: false,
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

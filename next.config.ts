import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fully client-side app: static export (out/ folder), runs on any static host.
  output: "export",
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

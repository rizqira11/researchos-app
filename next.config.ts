import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The proxy buffers request bodies; keep room for the 15 MB manuscript upload.
  experimental: { proxyClientMaxBodySize: "20mb" },
  images: {
    unoptimized: true,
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

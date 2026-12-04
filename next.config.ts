import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Standalone output is required for the Electron desktop shell to ship a
  // local Next server beside the app (see desktop/ and npm run desktop:dist).
  output: "standalone",
  // Electron loads http://127.0.0.1 — allow HMR / dev assets from that origin.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  // Hide the Next.js corner badge when the Electron shell boots Next.
  ...(process.env.BRAND_KIT_DESKTOP === "1" ? { devIndicators: false as const } : {}),
  cacheComponents: true,
  partialPrefetching: true,
  serverExternalPackages: ["pdf-parse"],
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

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Standalone output is required for the Electron desktop shell to ship a
  // local Next server beside the app (see desktop/ and npm run desktop:dist).
  // Brand Kit needs a Node PDF pipeline (pdf-parse / pdfjs); the desktop app
  // embeds that server — it is not a remote web hack.
  output: "standalone",
  // Electron loads http://127.0.0.1 — allow HMR / dev assets from that origin.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  // Hide the Next.js corner badge when the Electron shell boots Next.
  ...(process.env.BRAND_KIT_DESKTOP === "1" ? { devIndicators: false as const } : {}),
  cacheComponents: true,
  partialPrefetching: true,
  serverExternalPackages: ["pdf-parse", "pdfjs-dist"],
  // Next clones request bodies at 10 MB by default. Brand Kit accepts 300 MB PDFs
  // on the local desktop server; without this, dev truncates the file and parsing fails.
  experimental: {
    proxyClientMaxBodySize: "300mb",
  },
  // pdfjs loads its worker via a dynamic path; NFT often drops it unless listed.
  outputFileTracingIncludes: {
    "/api/brand-kit": [
      "./node_modules/pdfjs-dist/legacy/build/pdf.mjs",
      "./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs",
      "./node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs",
      "./node_modules/pdfjs-dist/package.json",
    ],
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

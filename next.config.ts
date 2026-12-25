import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Auth-dependent pages are rendered per request; we opt out of Cache Components to keep
  // session handling simple and avoid caching user data.
  cacheComponents: false,
  poweredByHeader: false,
  // pdfkit reads its own font metrics from node_modules at runtime; the report fonts ship in assets/fonts.
  serverExternalPackages: ["pdfkit", "sharp"],
  outputFileTracingIncludes: {
    "/api/analyses/[id]/export": ["./assets/fonts/**/*"],
    "/inceleme/[token]/pdf": ["./assets/fonts/**/*"],
    // Creative fonts (P2.1): preview route and the Üret page's download action.
    // The "made with AI" notice on mannequin pictures is drawn with a creative font.
    "/api/genai": ["./assets/fonts/creative/**/*"],
    "/api/cron/jobs": ["./assets/fonts/creative/**/*"],
    "/api/creative/preview": ["./assets/fonts/creative/**/*"],
    // Layered editor (P10.1): preview, download and template routes measure and draw with the same fonts.
    "/api/creative/editor": ["./assets/fonts/creative/**/*"],
    "/panel/uret/duzenle": ["./assets/fonts/creative/**/*"],
    // Campaign package (P9.1) also writes the PDF check report with the report fonts.
    "/panel/uret": ["./assets/fonts/creative/**/*", "./assets/fonts/*.ttf"],
  },
  // The analysis upload can carry still frames, a short 16 kHz audio clip and a landing screenshot.
  experimental: { proxyClientMaxBodySize: "16mb" },
  // Lets the end-to-end suite run an isolated demo-mode server next to a dev server.
  distDir: process.env.NEXT_DIST_DIR || ".next",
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

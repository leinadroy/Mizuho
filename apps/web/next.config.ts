import path from "node:path";
import type { NextConfig } from "next";

// Akar monorepo: dibutuhkan agar Turbopack bisa membaca packages/shared (di luar apps/web).
const monorepoRoot = path.resolve(process.cwd(), "../..");

const nextConfig: NextConfig = {
  // Server mandiri untuk Docker (apps/web/Dockerfile); tidak berpengaruh ke `next dev`.
  output: "standalone",
  transpilePackages: ["@mizuho/shared"],
  outputFileTracingRoot: monorepoRoot,
  turbopack: {
    root: monorepoRoot,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

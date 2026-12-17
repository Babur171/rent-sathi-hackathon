import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // The e2e stack builds into its own folder so it never disturbs a running `pnpm dev`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  transpilePackages: ["@rentsathi/shared", "geist"],
};

export default nextConfig;

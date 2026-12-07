import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    turbo: {
      // react-pdf optionally requires the native `canvas` package, which the browser build doesn't need
      resolveAlias: { canvas: "./empty-module.ts" },
    },
  },
};

export default nextConfig;

import type { NextConfig } from "next";
import path from "path";

const sharedSrc = path.resolve(__dirname, "../../packages/shared/src");

const nextConfig: NextConfig = {
  transpilePackages: ["@fyp/shared"],
  turbopack: {
    resolveAlias: {
      "@fyp/shared": sharedSrc,
    },
  },
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      "@fyp/shared": sharedSrc,
    };
    return config;
  },
};

export default nextConfig;

import type { NextConfig } from "next";
import path from "path";

const sharedSrc = path.resolve(__dirname, "../../packages/shared/src");

const nextConfig: NextConfig = {
  transpilePackages: ["@unsupervised-segmentation/shared"],
  turbopack: {
    resolveAlias: {
      "@unsupervised-segmentation/shared": sharedSrc,
    },
  },
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      "@unsupervised-segmentation/shared": sharedSrc,
    };
    return config;
  },
};

export default nextConfig;

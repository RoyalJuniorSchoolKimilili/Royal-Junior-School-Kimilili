import type { NextConfig } from "next";

// Served from the custom domain root, so no basePath is needed.
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;

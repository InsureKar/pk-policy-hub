import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  eslint: {
    // Legacy files have pre-existing CRLF/any lint rules; run `npm run lint` separately
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;

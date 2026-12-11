import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pdfkit"],
  outputFileTracingIncludes: {
    "/api/receipts/[id]": ["./public/rancho-logo.png"],
  },
};

export default nextConfig;

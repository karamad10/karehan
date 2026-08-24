import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Apple requires the AASA to be served as application/json with no redirect.
  // The file lives at public/.well-known/apple-app-site-association (no
  // extension), so set its content type explicitly (audit #17).
  async headers() {
    return [
      {
        source: "/.well-known/apple-app-site-association",
        headers: [{ key: "Content-Type", value: "application/json" }],
      },
    ];
  },
};

export default nextConfig;

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Apple requires the AASA to be served as application/json with no redirect.
  // The file lives at public/.well-known/apple-app-site-association (no
  // extension), so set its content type explicitly (audit #17).
  async headers() {
    return [
      {
        // Same baseline as the website. Framing is refused so the admin can't
        // be loaded inside another site (clickjacking).
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        source: "/.well-known/apple-app-site-association",
        headers: [{ key: "Content-Type", value: "application/json" }],
      },
    ];
  },
};

export default nextConfig;

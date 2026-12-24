import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
// Search engines stay blocked until SITE_INDEXABLE=true is set (go-live on the real domain).
const siteIndexable = process.env.SITE_INDEXABLE === "true";
const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: "55mb" } },
  logging: { serverFunctions: false, browserToTerminal: false },
  compress: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "dashboard.zuwara.sa",
        pathname: "/storage/**",
      },
      {
        protocol: "https",
        hostname: "dashboard.zuwara.sa",
        pathname: "/asset/**",
      },
      {
        protocol: "https",
        hostname: "dashboardvisit.zuwara.sa",
        pathname: "/storage/**",
      },
      {
        protocol: "https",
        hostname: "dashboardvisit.zuwara.sa",
        pathname: "/images/**",
      },
    ],
  },
  async redirects() {
    return [
      {
        source: "/",
        destination: "/ar",
        permanent: false,
        missing: [{ type: "cookie", key: "NEXT_LOCALE", value: "(en|ar)" }],
      },
      ...["", "/en", "/ar"].map(prefix => ({
        source: `${prefix}/healthcare/doctors/:path*`,
        destination: `${prefix}/healthcare/consultants/:path*`,
        permanent: true,
      })),
      { source: "/privacy", destination: "/privacy-policy", permanent: true },
      {
        source: "/ar/privacy",
        destination: "/ar/privacy-policy",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "(?:www\\.)?zuwara\\.net" }],
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/.well-known/apple-app-site-association",
        headers: [{ key: "Content-Type", value: "application/json" }],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(self), geolocation=(self)",
          },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          // Applies to every response (pages, images, files) and overrides page-level robots meta.
          ...(siteIndexable
            ? []
            : [{ key: "X-Robots-Tag", value: "noindex, nofollow" }]),
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);

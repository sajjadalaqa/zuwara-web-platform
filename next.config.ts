import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
// Search engines stay blocked until SITE_INDEXABLE=true is set (go-live on the real domain).
const siteIndexable = process.env.NODE_ENV === "production" && process.env.SITE_INDEXABLE === "true";
const excluded = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];

// Include direct, localized and rewritten paths, including file routes outside the proxy matcher.
const privatePaths = [
  "/:area(dashboard|account|api|app|book|booking|cart|checkout|payment|payments|appointments|documents|records|prescriptions|search)/:path*",
  "/:auth(login|register|verify-otp|forgot-password|reset-password|session-refresh|login-page|register-page|verify-otp-page|forgot-password-page|reset-password-page|session-refresh-page)/:path*",
  "/healthcare/:directory(consultants|doctors)/:slug/book/:path*",
  "/provider/:id/book/:path*",
  "/therapy/:id/availability/:path*",
];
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
      ...["", "/en", "/ar"].flatMap(prefix => {
        const target = prefix === "/ar" ? prefix : "";
        return [
          { source: prefix + "/about-us", destination: target + "/about", permanent: true },
          { source: prefix + "/insights", destination: target + "/blog", permanent: true },
          { source: prefix + "/consultants/:path*", destination: target + "/healthcare/consultants/:path*", permanent: true },
        ];
      }),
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
        // Only the canonical Saudi host can opt in. This also covers .net and preview aliases.
        missing: siteIndexable ? [{ type: "host", value: "www\\.zuwara\\.sa" }] : [],
        headers: excluded,
      },
      ...privatePaths.map(path => ({
        source: "/:locale(ar|en)?" + path,
        headers: excluded,
      })),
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
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);

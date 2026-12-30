import type { MetadataRoute } from "next";
import { SITE_INDEXABLE } from "@/data/site";
import { SEO_ORIGIN } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  // Crawlers need to see noindex responses. Authentication protects private data.
  return {
    rules: { userAgent: "*", allow: "/" },
    ...(SITE_INDEXABLE && { sitemap: SEO_ORIGIN + "/sitemap.xml" }),
  };
}

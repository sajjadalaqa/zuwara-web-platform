import type { MetadataRoute } from "next";
import { SITE_INDEXABLE, SITE_URL } from "@/data/site";

export default function robots(): MetadataRoute.Robots {
  // Crawlers need to see noindex responses. Authentication protects private data.
  return {
    rules: { userAgent: "*", allow: "/" },
    ...(SITE_INDEXABLE && { sitemap: SITE_URL + "/sitemap.xml" }),
  };
}

import type { MetadataRoute } from "next";
import { getBlogs } from "@/lib/api/d4h/blogs";
import { blogId, blogPath } from "@/lib/blog-slugs";

import { getZuwaraHomeData } from "@/lib/api/zuwara/home";
import { doctorSlug, specialtySlug } from "@/lib/api/zuwara/slugs";

import { SEO_ORIGIN as SITE_URL, pageAlternates } from "@/lib/seo";

const routes = [
  ["/en", 1, "weekly"],
  ["/healthcare", 0.9, "daily"],
  ["/healthcare/consultants", 0.9, "daily"],
  ["/healthcare/specialties", 0.85, "weekly"],
  ["/home-services", 0.9, "daily"],
  ["/how-it-works", 0.8, "monthly"],
  ["/blog", 0.75, "weekly"],
  ["/about", 0.7, "monthly"],
  ["/contact", 0.65, "monthly"],
  ["/help", 0.7, "monthly"],
  ["/download", 0.65, "monthly"],
  ["/privacy-policy", 0.3, "yearly"],
  ["/account-deletion", 0.4, "yearly"],
  ["/data-deletion", 0.4, "yearly"],
  ["/terms", 0.3, "yearly"],
  ["/ar", 0.75, "weekly"],
] as const;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lastModified = new Date();
  const staticRoutes: MetadataRoute.Sitemap = routes.map(([path, priority, changeFrequency]) => ({
    url: `${SITE_URL}${path}`,
    lastModified,
    changeFrequency,
    priority,
  }));
  const [healthcare, blogs, arabicBlogs] = await Promise.all([getZuwaraHomeData(), getBlogs("en"), getBlogs("ar")]);
  const specialties: MetadataRoute.Sitemap = healthcare.categories.map((item) => ({
    url: `${SITE_URL}/healthcare/specialties/${specialtySlug(item.title, item.id)}`,
    lastModified,
    changeFrequency: "weekly",
    priority: 0.75,
  }));
  const doctors: MetadataRoute.Sitemap = healthcare.doctors.map((doctor) => ({
    url: `${SITE_URL}/healthcare/consultants/${doctorSlug(doctor.name, doctor.id)}`,
    lastModified,
    changeFrequency: "daily",
    priority: 0.8,
  }));
  const translations = new Map(arabicBlogs.map(post => [blogId(post.slug), post.slug]));
  const articles: MetadataRoute.Sitemap = blogs.flatMap(post => {
    const id = blogId(post.slug);
    const slug = id && translations.get(id);
    if (!slug) return [{ url: SITE_URL + blogPath("en", post.slug) }];
    const { languages } = pageAlternates("en", blogPath("en", post.slug), blogPath("en", slug));
    return [languages["en-SA"], languages["ar-SA"]].map(url => ({ url, alternates: { languages } }));
  });
  return [...staticRoutes, ...specialties, ...doctors, ...articles];
}

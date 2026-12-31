import { unstable_cache } from "next/cache";
import { connection } from "next/server";
import { getZuwaraV2 } from "@/lib/api/zuwara/v2";
import { d4hV2 } from "@/lib/api/d4h/v2";
import { allPages, buildSitemap, type Article, type Category, type Plan, type Profile } from "@/lib/sitemap";

// Only anonymous API calls belong here. The homepage and interactive directory
// read patient sessions and may include company-specific consultants.
const publicSitemap = unstable_cache(async () => {
  const blogs = (locale: string) => allPages(page =>
    d4hV2<Article[]>("/blogs?per_page=50&page=" + page, { locale }));
  const [consultants, categories, plans, providers, en, ar] = await Promise.all([
    allPages(page => getZuwaraV2<Profile[]>("/consultants?per_page=50&page=" + page)),
    getZuwaraV2<Category[]>("/consultant-categories"),
    allPages(page => getZuwaraV2<Plan[]>("/public/therapy-plans?per_page=12&page=" + page)),
    allPages(page => d4hV2<Profile[]>("/providers?per_page=50&page=" + page)),
    blogs("en"), blogs("ar"),
  ]);
  if (!consultants.length || !categories.data.length) throw Error("Empty public directory");
  return buildSitemap({ consultants, categories: categories.data, plans, providers, en, ar });
}, ["public-bilingual-sitemap-v2"], { revalidate: 3600 });

export default async function sitemap() {
  // Keep builds independent of backend availability. Cache only complete results.
  await connection();
  return publicSitemap();
}

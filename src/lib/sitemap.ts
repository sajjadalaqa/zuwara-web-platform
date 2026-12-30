import type { MetadataRoute } from "next";
import type { V2Envelope } from "./api/zuwara/v2";
import { pagination } from "./api/pagination";
import { doctorSlug, specialtySlug, therapySlug } from "./api/zuwara/slugs";
import { blogPath, blogSlug } from "./blog-slugs";
import { isTestProfile, isUnverifiedProvider, pageAlternates, SEO_ORIGIN } from "./seo";
import { services, specialties, articles } from "@/data/site";

type Row = {
  id: number;
  is_test?: boolean;
  deleted_at?: string | null;
  is_active?: boolean;
  is_published?: boolean;
  updated_at?: string | null;
};
export type Profile = Row & { name: string; name_ar?: string | null };
export type Category = Row & { title: string };
export type Plan = Row & { title: { en?: string | null; ar?: string | null } };
export type Article = Category & { published_at: string | null };

function eligible(row: Row) {
  if (!Number.isSafeInteger(row.id) || row.id < 1) throw Error("Invalid sitemap record");
  return !row.is_test && !row.deleted_at && row.is_active !== false && row.is_published !== false;
}

// Reject incomplete generations rather than caching a partial list.
export async function allPages<T extends Row>(read: (page: number) => Promise<V2Envelope<T[]>>) {
  const rows = new Map<number, T>();
  let total: number | undefined;
  for (let page = 1; page <= 100; page++) {
    const response = await read(page);
    const info = pagination(response);
    total ??= info.total;
    if (info.current_page !== page || total !== info.total || info.has_more !== (page < info.last_page)) {
      throw Error("Inconsistent sitemap pagination");
    }
    const previous = rows.size;
    for (const row of response.data) rows.set(row.id, row);
    if (!info.has_more) {
      if (rows.size !== total) throw Error("Incomplete sitemap catalog");
      return [...rows.values()];
    }
    if (rows.size === previous) throw Error("Repeated sitemap page");
  }
  throw Error("Sitemap pagination limit exceeded");
}

const publicPaths = [
  "/", "/healthcare", "/healthcare/consultants", "/healthcare/specialties",
  "/home-services", "/categories", "/provider", "/services", "/therapy",
  "/how-it-works", "/blog", "/about", "/contact", "/help", "/faq", "/download",
  "/privacy-policy", "/account-deletion", "/data-deletion",
  ...services.map(item => "/services/" + item.slug),
  ...specialties.map(item => "/specialties/" + item.slug),
  // The listing redirects to /blog, but the original guides have their own pages.
  ...articles.map(item => "/insights/" + item.slug),
];

export function buildSitemap(catalog: {
  consultants: Profile[]; providers: Profile[]; categories: Category[];
  plans: Plan[]; en: Article[]; ar: Article[];
}): MetadataRoute.Sitemap {
  const entries = new Map<string, MetadataRoute.Sitemap[number]>();
  function add(url: string, row?: Row, languages?: Record<string, string>) {
    const date = row?.updated_at ? Date.parse(row.updated_at) : NaN;
    entries.set(url, {
      url,
      ...(languages && { alternates: { languages } }),
      ...(Number.isFinite(date) && date <= Date.now() && { lastModified: new Date(date).toISOString() }),
    });
  }
  function pair(path: string, arabic = path, en?: Row, ar = en) {
    const { languages } = pageAlternates("en", path, arabic);
    add(languages["en-SA"], en, languages);
    add(languages["ar-SA"], ar, languages);
  }
  for (const path of publicPaths) pair(path);
  for (const row of catalog.categories.filter(eligible)) {
    if (!row.title?.trim()) throw Error("Missing specialty title");
    pair("/healthcare/specialties/" + specialtySlug(row.title, row.id), undefined, row);
  }
  for (const [kind, records] of [["consultant", catalog.consultants], ["provider", catalog.providers]] as const) {
    for (const row of records.filter(eligible)) {
      if (!row.name?.trim()) throw Error("Missing profile name");
      if (kind === "provider" && isUnverifiedProvider(row.id)) continue;
      if (isTestProfile(row.name, row.name_ar)) continue;
      pair(kind === "provider" ? "/provider/" + row.id : "/healthcare/consultants/" + doctorSlug(row.name, row.id), undefined, row);
    }
  }
  for (const row of catalog.plans.filter(eligible)) {
    const en = row.title.en || row.title.ar;
    if (!en) throw Error("Missing therapy title");
    pair("/therapy/" + therapySlug(en, row.id), "/therapy/" + therapySlug(row.title.ar || en, row.id), row);
  }

  function published(rows: Article[]) {
    return new Map(rows.filter(row => eligible(row) && row.published_at && Date.parse(row.published_at) <= Date.now())
      .map(row => [row.id, row]));
  }
  const en = published(catalog.en), ar = published(catalog.ar);
  for (const id of new Set([...en.keys(), ...ar.keys()])) {
    const english = en.get(id), arabic = ar.get(id);
    const e = english && blogPath("en", blogSlug(id, english.title, "en"));
    const a = arabic && blogPath("en", blogSlug(id, arabic.title, "ar"));
    if (e && a) pair(e, a, english, arabic);
    else if (e) add(SEO_ORIGIN + e, english);
    else if (a) add(SEO_ORIGIN + "/ar" + a, arabic);
  }
  return [...entries.values()];
}

type BlogSlugs = { en: string; ar: string };

// Preserve the public addresses of the original articles if an editor renames them.
const published: Record<number, BlogSlugs> = {
  17: { en: "family-counselling-online", ar: "الإرشاد-الأسري-عن-بعد" },
  18: { en: "home-nursing-in-saudi-arabia", ar: "التمريض-المنزلي-في-السعودية" },
  19: { en: "home-lab-tests", ar: "التحاليل-المخبرية-المنزلية-في-السعودية" },
  20: { en: "online-pediatrician-consultation", ar: "استشارة-طبيب-أطفال-عن-بعد" },
  21: { en: "online-psychiatrist-consultation", ar: "استشارة-طبيب-نفسي-عن-بعد" },
  22: { en: "online-therapy-in-saudi-arabia", ar: "العلاج-النفسي-عن-بعد-في-السعودية" },
  23: { en: "telemedicine-in-saudi-arabia", ar: "الطب-الاتصالي-في-السعودية" },
};

// Both languages use the English address. Arabic names remain inbound aliases.
export function blogSlug(id: number, title: string) {
  if (published[id]) return published[id].en;
  const parts = title.split("|").map(part => part.trim()).filter(Boolean);
  const part = parts.find(value => /\p{Script=Latin}/u.test(value)) || "";
  const stem = part.normalize("NFKD").toLowerCase().replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  // The suffix keeps future duplicate titles distinct and old links resolvable after edits.
  return (stem || "article") + "--" + id;
}

export function legacyBlogSlug(slug: string) {
  return Object.values(published).find(names => names.ar === slug)?.en;
}

export function blogId(slug: string): number | null {
  for (const [id, names] of Object.entries(published)) {
    if (slug === names.en || slug === names.ar) return Number(id);
  }
  const suffix = slug.match(/--([1-9]\d*)$/);
  return suffix && Number.isSafeInteger(Number(suffix[1])) ? Number(suffix[1]) : null;
}

export function blogPath(locale: string, slug: string) {
  return (locale === "ar" ? "/ar/blog/" : "/blog/") + encodeURIComponent(slug);
}

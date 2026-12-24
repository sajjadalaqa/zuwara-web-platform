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

export function blogSlug(id: number, title: string, locale: string) {
  const lang = locale === "ar" ? "ar" : "en";
  if (published[id]) return published[id][lang];
  const parts = title.split("|").map(part => part.trim()).filter(Boolean);
  const script = lang === "ar" ? /\p{Script=Arabic}/u : /\p{Script=Latin}/u;
  const part = parts.find(value => script.test(value)) || parts[0] || "";
  const stem = part.normalize("NFKC").toLowerCase().replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
  // The suffix keeps future duplicate titles distinct and old links resolvable after edits.
  return (stem || (lang === "ar" ? "مقال" : "article")) + "--" + id;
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

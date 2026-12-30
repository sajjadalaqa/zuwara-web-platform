// Use the Saudi production origin even for secondary hosts. Only pass public
// route paths built from validated content, never raw request URLs.
export const SEO_ORIGIN = "https://www.zuwara.sa";

export function pageAlternates(locale: string, path: string, arabicPath = path) {
  const en = new URL(path === "/" ? "/en" : path, SEO_ORIGIN).href;
  const ar = new URL(arabicPath === "/" ? "/ar" : "/ar" + arabicPath, SEO_ORIGIN).href;
  return {
    canonical: locale === "ar" ? ar : en,
    languages: { "en-SA": en, "ar-SA": ar, "x-default": ar },
  };
}

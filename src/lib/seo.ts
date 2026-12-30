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

// Match profile names only. Service titles such as "Lab Tests" are legitimate.
export function isTestProfile(...names: (string | null | undefined)[]) {
  return names.some(name => name && /(?:^|[^\p{L}])(?:test(?:ing)?|demo|dummy|\u0627\u062e\u062a\u0628\u0627\u0631|\u062a\u062c\u0631\u064a\u0628\u064a\u0629?)(?!\p{L})/iu.test(name));
}

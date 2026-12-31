import type { Metadata } from "next";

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

// Pending catalog confirmation. This affects search only, never booking access.
export function isUnverifiedProvider(id: number) {
  return id === 1107;
}

type PublicLinks = { canonical: string; languages?: Record<string, string> };

export function publicImage(url?: string | null) {
  return url && /^https:\/\/(?:dashboardvisit|dashboard)\.zuwara\.sa\//i.test(url) ? url : undefined;
}

export function publicMetadata(
  locale: string, alternates: PublicLinks, title: string, description: string,
  options: { image?: string | null; type?: "article" | "profile"; articleHost?: string | null } = {},
): Metadata {
  const ar = locale === "ar";
  const brand = ar ? "زوارة" : "Zuwara";
  const branded = /(?:^|\s)(?:Zuwara|زوارة)(?:$|\s|[،,.])/i.test(title) ? title : title + " | " + brand;
  const trusted = publicImage(options.image);
  // Keep social previews on the shared domain. Search canonicals always stay on .sa.
  const netArticle = options.type === "article" && options.articleHost?.toLowerCase() === "www.zuwara.net";
  const socialOrigin = netArticle ? "https://www.zuwara.net" : SEO_ORIGIN;
  const socialUrl = netArticle ? socialOrigin + new URL(alternates.canonical).pathname : alternates.canonical;
  // Serve article covers through the public site's allowlisted Next image optimizer.
  const cover = options.type === "article" && trusted &&
    /^https:\/\/dashboardvisit\.zuwara\.sa\/storage\//.test(trusted);
  const image = cover
    ? { url: socialOrigin + "/_next/image?url=" + encodeURIComponent(trusted) + "&w=1200&q=75", alt: title }
    : trusted
    ? { url: trusted, alt: title }
    : { url: socialOrigin + "/brand/zuwara-logo.png", alt: brand };
  const shared = { title: branded, description, images: [image] };
  return {
    title: { absolute: branded }, description, alternates,
    openGraph: {
      ...shared, type: options.type ?? "website", url: socialUrl,
      siteName: brand, locale: ar ? "ar_SA" : "en_SA",
      ...(alternates.languages && { alternateLocale: [ar ? "en_SA" : "ar_SA"] }),
    },
    twitter: { ...shared, card: trusted ? "summary_large_image" : "summary" },
  };
}

import { publicImage, pageAlternates, SEO_ORIGIN } from "./seo";

const root = SEO_ORIGIN + "/";
const organization = {
  "@type": "Organization",
  "@id": root + "#organization",
  name: "زوارة",
  alternateName: "Zuwara",
  url: root,
  logo: root + "brand/zuwara-logo.png",
};

export const websiteGraph = {
  "@context": "https://schema.org",
  "@graph": [
    organization,
    {
      "@type": "WebSite",
      "@id": root + "#website",
      name: organization.name,
      alternateName: organization.alternateName,
      url: root,
      inLanguage: ["ar-SA", "en-SA"],
      publisher: { "@id": organization["@id"] },
    },
  ],
};

function page(type: string, locale: string, path: string) {
  return {
    "@context": "https://schema.org",
    "@type": type,
    url: pageAlternates(locale, path).canonical,
    inLanguage: locale === "ar" ? "ar-SA" : "en-SA",
  };
}

export function specialtySchema(locale: string, path: string, name: string, description?: string) {
  return { ...page("MedicalWebPage", locale, path), name, description };
}

export function serviceSchema(locale: string, path: string, name: string, description: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    url: pageAlternates(locale, path).canonical,
    name, description,
  };
}

export function profileSchema(locale: string, path: string, name: string, classification: string, image?: string | null) {
  const profile = page("ProfilePage", locale, path);
  return {
    ...profile,
    mainEntity: {
      "@type": "Person",
      name,
      url: profile.url,
      jobTitle: classification || undefined,
      image: publicImage(image),
    },
  };
}

export function articleSchema(locale: string, path: string, post: {
  headline: string; description: string; date: string; image?: string;
}) {
  const article = page("BlogPosting", locale, path);
  const published = Date.parse(post.date);
  return {
    ...article,
    mainEntityOfPage: article.url,
    headline: post.headline,
    description: post.description || undefined,
    datePublished: Number.isFinite(published) ? new Date(published).toISOString() : undefined,
    image: publicImage(post.image),
    publisher: organization,
  };
}

export function breadcrumbSchema(locale: string, items: Array<{ label: string; href?: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map(({ label, href }, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: label,
      item: href ? pageAlternates(locale, href).canonical : undefined,
    })),
  };
}

import { getUiText } from "@/i18n/server-ui-text";
import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { Header } from "@/components/Header";
import { readHeaderSession } from "@/lib/auth/session";
import { Footer } from "@/components/Footer";
import { JsonLd } from "@/components/JsonLd";
import { SITE_INDEXABLE, SITE_URL } from "@/data/site";
import SiteChrome from "./SiteChrome";
import AppDownloadCard from "@/components/AppDownloadCard";
import LocaleDocument from "./LocaleDocument";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const isArabic = locale === "ar";

  return {
    metadataBase: new URL(SITE_URL),
    title: { default: isArabic ? "زوارة | رعاية صحية وخدمات منزلية متكاملة" : "Zuwara | Connected healthcare and home services", template: isArabic ? "%s | زوارة" : "%s | Zuwara" },
    description: isArabic
      ? "تصفّح الاستشاريين واحجز استشارة عن بُعد أو اطلب زيارة منزلية مع زوارة."
      : "Find a consultant, book an online appointment or request a home visit with Zuwara.",
    // Public pages use the default. The host and private-route exclusions apply via HTTP.
    ...(!SITE_INDEXABLE && { robots: { index: false, follow: false } }),
  };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#602D8C" };

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const uiText = await getUiText();
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const { signedIn, sessionExpiresAt } = await readHeaderSession();

  return (
    <NextIntlClientProvider>
          <LocaleDocument locale={locale} />
          <JsonLd
            data={{
              "@context": "https://schema.org",
              "@type": "Organization",
              name: "Zuwara",
              url: SITE_URL,
              logo: `${SITE_URL}/brand/zuwara-logo.png`,
              sameAs: [],
            }}
          />
          <a className="skip-link" href="#main-content">{uiText("Skip to content")}</a>
          <SiteChrome><Header signedIn={signedIn} sessionExpiresAt={sessionExpiresAt} /></SiteChrome>
<main id="main-content">{children}</main>
<SiteChrome><Footer /></SiteChrome><SiteChrome hideOnCheckout><AppDownloadCard locale={locale} /></SiteChrome>
    </NextIntlClientProvider>
  );
}

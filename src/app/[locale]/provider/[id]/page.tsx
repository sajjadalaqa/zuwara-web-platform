import { isTestProfile, isUnverifiedProvider, pageAlternates, publicMetadata } from "@/lib/seo";
// src/app/[locale]/provider/[id]/page.tsx
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { homeServices } from "@/lib/api/d4h/bookings";
import ProviderDetail from "./ProviderDetail";
import { getD4hProvider } from "@/lib/api/d4h/providers";

type Props = { params: Promise<{ locale: string; id: string }> };

export async function generateMetadata({ params }: Props) {
  const { locale, id } = await params;
  const t = await getTranslations({ locale, namespace: "providerDetail" });
  const p = await getD4hProvider(id, locale);
  if (!p || isUnverifiedProvider(p.id) || isTestProfile(p.name)) return { robots: { index: false, follow: false } };
  return publicMetadata(locale, pageAlternates(locale, "/provider/" + p.id),
    p.name + " | " + t("metaSuffix"),
    locale === "ar" ? "استعرض الخدمات المنزلية التي يقدمها " + p.name + " وتحقّق من توفر الخدمة في منطقتك."
      : "Browse home services from " + p.name + " and check availability at your address.");
}

export default async function ProviderDetailPage({ params }: Props) {
  const { id, locale } = await params;
  const provider = await getD4hProvider(id, locale);
  if (!provider) notFound();
  const services = await homeServices(Number(id)).catch(() => null);
  return <ProviderDetail provider={provider} services={services} />;
}
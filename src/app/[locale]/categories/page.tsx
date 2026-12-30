import { landingMetadata } from "@/lib/landing-metadata";
// src/app/[locale]/Categories/page.tsx
import CategoriesView from "./CategoriesView";
import { getD4hCategories } from "@/lib/api/d4h/catalog";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props) {
  return landingMetadata((await params).locale, "/categories");
}

export default async function CategoriesPage({ params }: Props) {
  const { locale } = await params;
  const { categories } = await getD4hCategories(locale);
  return <CategoriesView categories={categories} />;
}
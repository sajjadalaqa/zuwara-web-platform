import { specialtySchema } from "@/lib/structured-data";
import { pageAlternates, publicMetadata } from "@/lib/seo";
import { getLocale } from "next-intl/server";
import { getUiText } from "@/i18n/server-ui-text";
import type { Metadata } from "next";
import { Link } from "@/i18n/navigation";
import { notFound } from "next/navigation";
import { Icon } from "@/components/Icon";
import { JsonLd } from "@/components/JsonLd";
import { PageHero } from "@/components/PageHero";
import { specialties } from "@/data/site";

export function generateStaticParams(){return specialties.map(({slug})=>({slug}))}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const item = specialties.find(entry => entry.slug === slug);
  if (!item) return {};
  const locale = await getLocale();
  const uiText = await getUiText();
  return publicMetadata(locale, pageAlternates(locale, "/specialties/" + slug),
    uiText(item.title), uiText(item.description));
}
export default async function SpecialtyPage({params}:{params:Promise<{slug:string}>}){
  const locale = await getLocale();
  const uiText = await getUiText();const {slug}=await params;const item=specialties.find(s=>s.slug===slug);if(!item)notFound();return <><JsonLd data={specialtySchema(locale, "/specialties/" + item.slug, uiText(item.title) + " · " + uiText("Consultations"), uiText(item.description))} /><PageHero eyebrow={uiText("Medical specialty")} title={`${uiText(item.title)} · ${uiText("Consultations")}`} description={uiText(item.description)}/><section className="content-section"><div className="container content-grid"><article className="prose"><h2>{uiText("Find the appropriate care path")}</h2><p>{uiText("This specialty page is prepared to receive verified consultant profiles, Arabic and English classification data, consultation durations, fees and date-specific slot states from the future public API.")}</p><h3>{uiText("Before you book")}</h3><ul><li>{uiText("Review each consultant's verified profile and classification.")}</li><li>{uiText("Choose a consultation duration that is enabled for that consultant.")}</li><li>{uiText("Compare available and already-booked times for the selected date.")}</li><li>{uiText("Confirm the patient and review the complete payment summary.")}</li></ul><div className="notice">{uiText("For urgent or emergency symptoms, contact the appropriate local emergency service rather than waiting for an online appointment.")}</div></article><aside className="info-panel"><span className="eyebrow">{uiText("Prepared for live data")}</span><h3>{uiText(item.title)}</h3><ul><li><Icon name="check"/> {uiText("English and Arabic profiles")}</li><li><Icon name="check"/> {uiText("Duration-aware availability")}</li><li><Icon name="check"/> {uiText("Transparent appointment summaries")}</li></ul><Link href={`/consultants?specialty=${item.slug}`} className="button button-primary">{uiText("View consultants")}{" "}<Icon name="arrow" size={18}/></Link></aside></div></section></>}

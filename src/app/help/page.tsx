import { landingMetadata } from "@/lib/landing-metadata";
import { getLocale } from "next-intl/server";
import { useUiText } from "@/i18n/use-ui-text";
import type { Metadata } from "next";
import { Link } from "@/i18n/navigation";
import { Icon } from "@/components/Icon";
import { PageHero } from "@/components/PageHero";

export async function generateMetadata(): Promise<Metadata> {
  return landingMetadata(await getLocale(), "/help");
}


export default function HelpPage(){
  const uiText = useUiText();return <><PageHero eyebrow={uiText("Zuwara support")} title={uiText("How can we help?")} description={uiText("Choose the type of booking you need help with.")} action={false}/><section className="content-section"><div className="container support-grid"><article><Icon name="heart"/><h2>{uiText("Healthcare support")}</h2><p>{uiText("Questions about consultants, appointments, therapy, payment confirmation, reports, or prescriptions.")}</p><Link href="/contact" className="button button-primary">{uiText("Contact healthcare support")}</Link></article><article><Icon name="home"/><h2>{uiText("Home-service support")}</h2><p>{uiText("Questions about categories, providers, locations, service bookings, requests, tracking, or reviews.")}</p><Link href="/contact" className="button button-secondary">{uiText("Contact home-service support")}</Link></article></div></section></>}

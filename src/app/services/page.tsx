import { landingMetadata } from "@/lib/landing-metadata";
import { getLocale } from "next-intl/server";
import { useUiText } from "@/i18n/use-ui-text";
import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { ServiceCard } from "@/components/ServiceCard";
import { services } from "@/data/site";

export async function generateMetadata(): Promise<Metadata> {
  return landingMetadata(await getLocale(), "/services");
}


export default function ServicesPage(){
  const uiText = useUiText();return <><PageHero eyebrow={uiText("Explore care")} title={uiText("Services designed around the way you live.")} description={uiText("Compare online consultations, therapy sessions and home visits to find the service you need.")}/><section className="content-section"><div className="container"><div className="listing-toolbar"><div className="category-pills"><span>{uiText("All services")}</span><span>{uiText("Consultations")}</span><span>{uiText("Home care")}</span><span>{uiText("Diagnostics")}</span><span>{uiText("Wellness")}</span></div></div><div className="service-grid">{services.map((service,index)=><ServiceCard key={service.slug} service={service} index={index}/>)}</div></div></section></>}

import { landingMetadata } from "@/lib/landing-metadata";
import { getLocale } from "next-intl/server";
import { useUiText } from "@/i18n/use-ui-text";
import type { Metadata } from "next";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { Icon } from "@/components/Icon";
import { PageHero } from "@/components/PageHero";

export async function generateMetadata(): Promise<Metadata> {
  return landingMetadata(await getLocale(), "/about");
}

export default function About(){
  const uiText = useUiText();return <><PageHero eyebrow={uiText("About Zuwara")} title={uiText("Healthcare from home with Zuwara")} description={uiText("Find a consultant for an online appointment or arrange a home visit in your area.")}/><section className="content-section"><div className="container split"><div className="image-collage"><Image className="collage-main" src="/images/care-3.png" alt={uiText("Healthcare professional speaking with a patient")} width={520} height={520}/><Image className="collage-small" src="/images/care-1.png" alt={uiText("Clinical care environment")} width={250} height={250}/></div><article className="prose"><span className="eyebrow">{uiText("Our direction")}</span><h2>{uiText("Your care before and after a visit")}</h2><p>{uiText("Compare available appointments, choose the patient and review the fee. After your visit, check your account for reports and follow-up details.")}</p><h3>{uiText("What you can expect")}</h3><ul><li>{uiText("Service details before you book")}</li><li>{uiText("Privacy and secure handling of sensitive information")}</li><li>{uiText("Arabic and English experiences")}</li><li>{uiText("Access from your phone or computer")}</li><li>{uiText("Appointment and payment status updates")}</li></ul><Link href="/services" className="button button-primary">{uiText("Explore services")}{" "}<Icon name="arrow" size={18}/></Link></article></div></section></>}

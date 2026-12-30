import { landingMetadata } from "@/lib/landing-metadata";
import { getLocale } from "next-intl/server";
import { useUiText } from "@/i18n/use-ui-text";
import type { Metadata } from "next";
import { Link } from "@/i18n/navigation";
import { JsonLd } from "@/components/JsonLd";
import { PageHero } from "@/components/PageHero";

export async function generateMetadata(): Promise<Metadata> {
  return landingMetadata(await getLocale(), "/faq");
}

const faqs=[["How do I choose a consultant?","Use specialty, classification, duration and date filters, then review the consultant profile before booking."],["Can I book for a family member?","Choose the family member’s profile before booking. If the profile is missing, check your family members in your account or contact support."],["When is a payment considered confirmed?","Check the payment status in your booking details. If you were charged but the payment is still pending, contact support before paying again."],["Are home services and consultations the same booking?","No. Each consultation and home visit has its own booking details, time and payment status."],["Can I use the website in Arabic?","Yes. Use the language switch at the top of the page to choose Arabic or English."]];
export default function Faq(){
  const uiText = useUiText();return <><JsonLd data={{"@context":"https://schema.org","@type":"FAQPage",mainEntity:faqs.map(([question,answer])=>({"@type":"Question",name:uiText(question),acceptedAnswer:{"@type":"Answer",text:uiText(answer)}}))}}/><PageHero eyebrow={uiText("Help center")} title={uiText("Questions, answered clearly.")} description={uiText("Understand appointments, payments, consultations and services before you begin.")}/><section className="content-section"><div className="container faq-page-layout"><aside><span className="eyebrow">{uiText("Browse answers")}</span><h2>{uiText("Support without the guesswork.")}</h2><p>{uiText("For questions about a specific booking, contact the support team.")}</p><Link href="/contact">{uiText("Contact Us")}</Link></aside><div className="faq-list">{faqs.map(([q,a],index)=><details key={uiText(q)} open={index===0}><summary>{uiText(q)}<span>+</span></summary><p>{uiText(a)}</p></details>)}</div></div></section></>}

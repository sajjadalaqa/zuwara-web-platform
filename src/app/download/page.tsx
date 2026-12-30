import { landingMetadata } from "@/lib/landing-metadata";
import { getUiText } from "@/i18n/server-ui-text";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import Image from "next/image";
import { PageHero } from "@/components/PageHero";
import { APP_STORE_URL, GOOGLE_PLAY_URL } from "@/data/site";

export async function generateMetadata(): Promise<Metadata> {
  return landingMetadata(await getLocale(), "/download");
}

export default async function Download(){
  const uiText = await getUiText();
  const ar = await getLocale() === "ar";
  return <>
    <PageHero eyebrow={uiText("Zuwara mobile")} title={uiText("Manage your appointments on your phone")} description={uiText("Use the Zuwara app to review appointments, family profiles, wallet activity and available reports.")} />
    <section className="content-section"><div className="container app-showcase">
      <div className="app-copy">
        <span className="eyebrow eyebrow-light">{uiText("App stores")}</span>
        <h2>{uiText("Download the Zuwara patient app")}</h2>
        <p>{ar ? "حمّل تطبيق زوارة على جهاز آيفون أو أندرويد من المتجر المناسب لجهازك." : "Download the Zuwara patient app for iPhone or Android from your device’s app store."}</p>
        <div className="hero-actions" style={{ marginTop: 24 }}><a href={APP_STORE_URL} className="button button-light">App Store</a><a href={GOOGLE_PLAY_URL} className="button button-light">Google Play</a></div>
      </div>
      <div className="phones"><Image src="/images/app-phone-1.png" alt={uiText("Zuwara mobile app")} width={260} height={540}/><Image src="/images/app-phone-2.png" alt={uiText("Zuwara appointment experience")} width={260} height={540}/></div>
    </div></section>
  </>;
}

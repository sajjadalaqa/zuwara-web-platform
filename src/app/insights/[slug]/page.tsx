import { pageAlternates, publicMetadata } from "@/lib/seo";
import { getLocale } from "next-intl/server";
import { getUiText } from "@/i18n/server-ui-text";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { articles } from "@/data/site";

export function generateStaticParams(){return articles.map(({slug})=>({slug}))}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const item = articles.find(entry => entry.slug === slug);
  if (!item) return {};
  const locale = await getLocale();
  const uiText = await getUiText();
  return publicMetadata(locale, pageAlternates(locale, "/insights/" + slug),
    uiText(item.title), uiText(item.excerpt), { type: "article" });
}
export default async function Article({params}:{params:Promise<{slug:string}>}){
  const uiText = await getUiText();const {slug}=await params;const article=articles.find(item=>item.slug===slug);if(!article)notFound();return <article className="content-section article-detail"><div className="container narrow prose"><span className="eyebrow">{uiText(article.category)} · {uiText(article.read)}</span><h1 className="article-title">{uiText(article.title)}</h1><p className="article-deck">{uiText(article.excerpt)}</p><div className="notice">{uiText("This is presentation copy. Medical articles must be completed, reviewed and approved before production publication.")}</div><h2 className="spaced-heading">{uiText("Before your appointment")}</h2><p>{uiText("Prepare the information most relevant to your concern, including symptoms, timing, existing conditions and current medication. Choose a quiet environment when the appointment is virtual.")}</p><h2>{uiText("During the consultation")}</h2><p>{uiText("Explain your concern clearly and ask questions whenever an instruction is unclear. Use the available document or image sharing tools only for relevant information.")}</p><h2>{uiText("After the consultation")}</h2><p>{uiText("Review the appointment information, follow-up recommendations and any reports made available through your account.")}</p><p><Link className="text-link" href="/insights">{uiText("← Back to all insights")}</Link></p></div></article>}

import { useUiText } from "@/i18n/use-ui-text";
import { Link } from "@/i18n/navigation";
import { JsonLd } from "./JsonLd";
import { useLocale } from "next-intl";
import { breadcrumbSchema } from "@/lib/structured-data";

export function Breadcrumbs({ items }: { items: Array<{ label: string; href?: string }> }) {
  const uiText = useUiText();
  const locale = useLocale();
  return <>
    <nav className="breadcrumbs" aria-label={uiText("Breadcrumb")}><ol>{items.map((item, index) => <li key={`${uiText(item.label)}-${index}`}>{item.href && index < items.length - 1 ? <Link href={item.href}>{uiText(item.label)}</Link> : <span aria-current={index === items.length - 1 ? "page" : undefined}>{uiText(item.label)}</span>}</li>)}</ol></nav>
    <JsonLd data={breadcrumbSchema(locale, items.map(item => ({ ...item, label: uiText(item.label) })))} />
  </>;
}

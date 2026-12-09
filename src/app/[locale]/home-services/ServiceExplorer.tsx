"use client";

import { useState, type MouseEvent } from "react";
import { useSearchParams } from "next/navigation";
import AddToCart from "@/components/cart/AddToCart";
import { Link } from "@/i18n/navigation";
import type { CatalogService } from "@/lib/api/d4h/catalog";
import { ArrowRight, BriefcaseMedical, ChevronDown, ChevronLeft, ChevronRight, LayoutGrid, Package, Search, SearchX } from "lucide-react";
import styles from "./ServiceCatalog.module.css";

const PAGE_SIZE = 12;
const resultsId = "service-results";

export default function ServiceExplorer({ services, locale }: { services: CatalogService[]; locale: string }) {
  const params = useSearchParams();
  const ar = locale === "ar";
  const t = (en: string, arabic: string) => ar ? arabic : en;
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const urlQuery = (params.get("q") ?? "").slice(0, 150);
  const [search, setSearch] = useState({ urlQuery, value: urlQuery });
  const query = search.urlQuery === urlQuery ? search.value : urlQuery;
  if (search.urlQuery !== urlQuery) setSearch({ urlQuery, value: urlQuery });
  const term = query.trim().toLowerCase();
  const filtered = term
    ? services.filter(service => (service.name + " " + (service.name_ar ?? "")).toLowerCase().includes(term))
    : services;
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const requested = query === urlQuery ? params.get("page") ?? "" : "";
  const requestedPage = /^\d+$/.test(requested) ? Number(requested) : 1;
  const page = Number.isSafeInteger(requestedPage) ? Math.min(pages, Math.max(1, requestedPage)) : 1;
  const start = (page - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);
  const pageNumbers = Array.from(new Set([1, page - 1, page, page + 1, pages]))
    .filter(value => value >= 1 && value <= pages).sort((a, b) => a - b);

  function href(nextPage: number, search = query, jump = true) {
    const next = new URLSearchParams(params.toString());
    if (nextPage > 1) next.set("page", String(nextPage));
    else next.delete("page");
    if (search) next.set("q", search);
    else next.delete("q");
    const searchString = next.toString();
    return "?" + searchString + (jump ? "#" + resultsId : "");
  }

  function changeSearch(value: string) {
    setSearch({ urlQuery, value });
    window.history.replaceState(null, "", href(1, value, false));
  }

  function navigate(event: MouseEvent<HTMLAnchorElement>, nextPage: number) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    window.history.pushState(null, "", href(nextPage));
    const results = document.getElementById(resultsId);
    results?.focus({ preventScroll: true });
    results?.scrollIntoView({ block: "start" });
  }

  return <section className={styles.results} id={resultsId} tabIndex={-1} aria-labelledby="service-results-title">
    <div className={styles.resultsHead}>
      <div className={styles.panelHead}><span className={styles.panelIcon}><LayoutGrid size={19} aria-hidden="true"/></span>
        <div><h2 id="service-results-title">{t("Available services", "الخدمات المتاحة")}</h2>
        <p className={styles.resultRange} aria-live="polite">
          {visible.length
            ? t(`Showing ${number.format(start + 1)}–${number.format(start + visible.length)} of ${number.format(filtered.length)}`,
              `عرض ${number.format(start + 1)}–${number.format(start + visible.length)} من ${number.format(filtered.length)}`)
            : t("No services to show", "لا توجد خدمات للعرض")}
        </p>
        </div>
      </div>
      <label className={styles.search}>
        <Search size={18} aria-hidden="true"/>
        <input type="search" maxLength={150} value={query} onChange={event => changeSearch(event.target.value)}
          placeholder={t("Search this category", "ابحث في هذه الفئة")} aria-label={t("Search services", "ابحث عن خدمة")}/>
      </label>
    </div>

    {visible.length > 0 ? <div className={styles.serviceList}>{visible.map(service => {
      const description = ar ? service.description_ar || service.description : service.description;
      const name = ar ? service.name_ar || service.name : service.name;
      const isPackage = service.itemType === "package";
      const finalPrice = service.price?.final;
      const price = typeof finalPrice === "string" && finalPrice.trim() ? Number(finalPrice) : NaN;
      return <article key={(service.itemType ?? "service") + ":" + service.id} className={styles.serviceCard}>
        <div className={styles.serviceContent}>
          <div className={styles.serviceHeading}>
            <span className={styles.serviceIcon}>{isPackage ? <Package size={21} aria-hidden="true"/> : <BriefcaseMedical size={21} aria-hidden="true"/>}</span>
            <div>{isPackage && <small>{t("Package", "باقة")}</small>}<h3 dir="auto">{name}</h3></div>
          </div>
          {description && <>
            <p className={styles.description} dir="auto">{description}</p>
            <details className={styles.serviceDetails}>
              <summary>{t("Service details", "تفاصيل الخدمة")}<ChevronDown size={15} aria-hidden="true"/></summary>
              <p dir="auto">{description}</p>
            </details>
          </>}
        </div>
        <div className={styles.servicePurchase}>
          {service.price && Number.isFinite(price) && price >= 0 && <div className={styles.price}>
            <span>{t("Price", "السعر")}</span><strong><bdi>{number.format(price)} <small>{service.price.currency}</small></bdi></strong>
          </div>}
          <div className={styles.bookActions}>
            <AddToCart service={service}/>
            {!service.special && <Link className={styles.providers} href={"/provider?service_id=" + service.id}>
              {t("View providers", "عرض مقدمي الخدمة")}<ArrowRight size={15} aria-hidden="true"/>
            </Link>}
          </div>
        </div>
      </article>;
    })}</div> : <div className={styles.empty}>
      <SearchX size={28} aria-hidden="true"/>
      <h3>{t("No services found", "لا توجد خدمات")}</h3>
      {term && <button type="button" onClick={() => changeSearch("")}>{t("Clear search", "مسح البحث")}</button>}
    </div>}

    {pages > 1 && <nav className={styles.pagination} aria-label={t("Service pages", "صفحات الخدمات")}>
      {page > 1 && <a href={href(page - 1)} onClick={event => navigate(event, page - 1)} aria-label={t("Previous page", "الصفحة السابقة")}>{ar ? <ChevronRight size={17}/> : <ChevronLeft size={17}/>}</a>}
      {pageNumbers.map((value, index) => <span className={styles.pageNumberGroup} key={value}>
        {index > 0 && value - pageNumbers[index - 1] > 1 && <span aria-hidden="true">…</span>}
        {value === page ? <span className={styles.currentPage} aria-current="page">{number.format(value)}</span> :
          <a href={href(value)} onClick={event => navigate(event, value)} aria-label={t(`Page ${number.format(value)}`, `صفحة ${number.format(value)}`)}>{number.format(value)}</a>}
      </span>)}
      {page < pages && <a href={href(page + 1)} onClick={event => navigate(event, page + 1)} aria-label={t("Next page", "الصفحة التالية")}>{ar ? <ChevronLeft size={17}/> : <ChevronRight size={17}/>}</a>}
    </nav>}
  </section>;
}

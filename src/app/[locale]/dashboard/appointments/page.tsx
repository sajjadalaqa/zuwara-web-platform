import { getUiText } from "@/i18n/server-ui-text";
import Link from "next/link";
import { ArrowUpRight, CalendarPlus, CalendarX2, ChevronLeft, ChevronRight, Layers, Zap } from "lucide-react";
import AppointmentCard from "./AppointmentCard";
import Toolbar from "./Toolbar";
import { copy } from "./copy";
import { fullDate, number, timeStr } from "./format";
import { getAppointments } from "./service";
import { STATUSES, type StatusFilter } from "./types";
import s from "./appointments.module.css";

type SearchParams = { status?: string; q?: string; page?: string };

export default async function AppointmentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const uiText = await getUiText();
  const { locale } = await params;
  const sp = await searchParams;
  const isAr = locale === "ar";
  const t = isAr ? copy.ar : copy.en;
  const prefix = isAr ? "/ar" : "";

  // Read + validate filters from the URL
  const status: StatusFilter = (STATUSES as readonly string[]).includes(sp.status ?? "")
    ? (sp.status as StatusFilter)
    : "all";
  const q = (sp.q ?? "").slice(0, 80);
  const requestedPage = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);

  const data = await getAppointments({ status, q, page: requestedPage }, locale);
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));

  const pageHref = (p: number) => {
    const u = new URLSearchParams();
    if (status !== "all") u.set("status", status);
    if (q) u.set("q", q);
    if (p > 1) u.set("page", String(p));
    const qs = u.toString();
    return `${prefix}/dashboard/appointments${qs ? `?${qs}` : ""}`;
  };

  const hasPrev = data.page > 1;
  const hasNext = data.page < pages;

  return (
    <div className={s.page}>
      <header className={s.head}>
        <div>
          <h2>{t.title}</h2>
          <p>{t.subtitle}</p>
        </div>
        <div className={s.headerActions}>
          <Link href={`${prefix}/healthcare/consultants`} className={s.bookBtn}>
            <CalendarPlus size={17} />
            {t.book}
          </Link>
          <Link href={`${prefix}/dashboard/instant`} className={s.bookBtn}>
            <Zap size={17} />
            {isAr ? "الاستشارات الفورية" : "Instant consultations"}
          </Link>
        </div>
      </header>

      <Toolbar
        locale={locale}
        status={status}
        q={q}
        counts={data.counts}
        labels={t.tabs}
        placeholder={t.search}
        clearLabel={t.clear}
      />

      {data.items.length === 0 ? (
        <div className={s.empty}>
          <span className={s.emptyIcon}><CalendarX2 size={26} /></span>
          <h3>{t.empty.title}</h3>
          <p>{t.empty.text}</p>
          <Link href={`${prefix}/healthcare/consultants`} className={s.bookBtn}>
            <CalendarPlus size={17} />
            {t.book}
          </Link>
        </div>
      ) : (
        <>
          <p className={s.total}>
            {number(data.total, locale)} {t.results}
          </p>

          <div className={s.list}>
            {data.items.map((entry) => entry.kind === "appointment" ? (
              <AppointmentCard key={entry.appointment.id} a={entry.appointment} t={t} locale={locale} prefix={prefix} />
            ) : (
              <article className={s.card} key={entry.groupId}>
                <span className={s.date}><Layers size={22} aria-hidden="true" /></span>
                <div className={s.body}>
                  <div className={s.top}>
                    <div className={s.whoText}>
                      <h3>{isAr ? "باقة علاجية" : "Therapy package"}</h3>
                      <p>{entry.first.provider.name}</p>
                    </div>
                    <span className={s.packageCount}>
                      {number(entry.sessionCount, locale)} {isAr ? "جلسات" : entry.sessionCount === 1 ? "session" : "sessions"}
                    </span>
                  </div>
                  <div className={s.meta}>
                    <span>{isAr ? "الموعد الأول" : "First appointment"} · {fullDate(entry.first.startsAt, locale)} · {timeStr(entry.first.startsAt, locale)}</span>
                  </div>
                  <div className={`${s.bottom} ${s.packageBottom}`}>
                    <Link className={`${s.btn} ${s.packageAction}`} href={`${prefix}/dashboard/therapy/groups/${entry.groupId}`}>
                      {isAr ? "عرض جميع الجلسات" : "See all sessions"}<ArrowUpRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {pages > 1 && (
            <nav className={s.pager} aria-label={uiText("Pagination")}>
              <Link
                href={pageHref(data.page - 1)}
                scroll={false}
                aria-disabled={!hasPrev}
                className={`${s.pageBtn} ${!hasPrev ? s.pageBtnOff : ""}`}
              >
                <ChevronLeft size={16} className={s.rtlFlip} />
                {t.pager.prev}
              </Link>
              <span className={s.pageInfo}>
                {t.pager.page} {number(data.page, locale)} {t.pager.of} {number(pages, locale)}
              </span>
              <Link
                href={pageHref(data.page + 1)}
                scroll={false}
                aria-disabled={!hasNext}
                className={`${s.pageBtn} ${!hasNext ? s.pageBtnOff : ""}`}
              >
                {t.pager.next}
                <ChevronRight size={16} className={s.rtlFlip} />
              </Link>
            </nav>
          )}
        </>
      )}
    </div>
  );
}

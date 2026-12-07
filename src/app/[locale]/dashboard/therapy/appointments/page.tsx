import Link from "next/link";
import { CalendarDays, Clock3, ArrowUpRight } from "lucide-react";
import { getLocale } from "next-intl/server";
import { allAppointments, startsAt } from "@/lib/api/zuwara/appointments";
import { getUiText } from "@/i18n/server-ui-text";
import s from "../therapy-history.module.css";

export default async function TherapyAppointmentsPage() {
  const [locale, appointments, uiText] = await Promise.all([getLocale(), allAppointments(), getUiText()]);
  const ar = locale === "ar";
  const copy = (en: string, arabic: string) => ar ? arabic : en;
  const prefix = (ar ? "/ar" : "") + "/dashboard";
  const sessions = appointments.filter((item) => /^therapy(?:[_-]|$)/i.test(item.kind) || Boolean(item.session_group_id))
    .sort((a, b) => startsAt(b).localeCompare(startsAt(a)));
  const when = new Intl.DateTimeFormat(ar ? "ar-SA-u-ca-gregory" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Riyadh" });
  const number = new Intl.NumberFormat(ar ? "ar-SA" : "en");
  return (
    <main className={s.page} dir={ar ? "rtl" : "ltr"}>
      <header className={`${s.hero} ${s.appointmentHero}`}>
        <div><span className={s.appointmentIcon}><CalendarDays size={23} aria-hidden="true" /></span><h1>{copy("My therapy appointments", "مواعيد العلاج")}</h1><p>{copy("Review your upcoming and past therapy sessions.", "راجع جلسات العلاج القادمة والسابقة.")}</p></div>
        <Link className={s.action} href={prefix + "/therapy"}>{copy("Browse therapy plans", "تصفح الخطط العلاجية")}</Link>
      </header>
      {sessions.length ? <section className={s.appointmentList}>
        <div className={s.appointmentHeading}><h2>{copy("All therapy sessions", "جميع جلسات العلاج")}</h2><span>{number.format(sessions.length)}</span></div>
        <div className={s.appointmentGrid}>
        {sessions.map((item) => (
          <article key={item.id} className={s.appointmentCard}>
            <div className={s.appointmentTop}>
              <span className={s.appointmentIcon}><CalendarDays size={20} aria-hidden="true" /></span>
              <div>
                <bdi className={s.reference}>{item.appointment_number}</bdi>
                <h3>{(ar ? item.doctor?.name_ar : null) || item.doctor?.name || copy("Therapy session", "جلسة علاج")}</h3>
              </div>
              <span className={s.status} data-status={item.status.code}>{uiText(item.status.key)}</span>
            </div>
            <div className={s.appointmentBottom}>
              <span><Clock3 size={15} aria-hidden="true" /><bdi>{startsAt(item) ? when.format(new Date(startsAt(item))) : "—"}</bdi></span>
              <Link className={s.action} href={item.session_group_id && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(item.session_group_id)
                ? prefix + "/therapy/groups/" + item.session_group_id + "#session-" + item.id
                : prefix + "/appointments/" + item.id}>{uiText("Appointment details")}<ArrowUpRight size={15} aria-hidden="true" /></Link>
            </div>
          </article>
        ))}
      </div></section> : <p className={`${s.card} ${s.appointmentEmpty}`}>{copy("Your booked therapy sessions will appear here.", "ستظهر جلسات العلاج المحجوزة هنا.")}</p>}
    </main>
  );
}

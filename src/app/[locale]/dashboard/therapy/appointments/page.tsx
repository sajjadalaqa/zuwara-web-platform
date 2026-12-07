import Link from "next/link";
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
  return (
    <main className={s.page} dir={ar ? "rtl" : "ltr"}>
      <header className={s.hero}>
        <div><h1>{copy("My therapy appointments", "مواعيد العلاج")}</h1><p>{copy("Review your upcoming and past therapy sessions.", "راجع جلسات العلاج القادمة والسابقة.")}</p></div>
        <Link className={s.action} href={prefix + "/therapy"}>{copy("Browse therapy plans", "تصفح الخطط العلاجية")}</Link>
      </header>
      {sessions.length ? <div className={s.cards}>
        {sessions.map((item) => (
          <article key={item.id} className={s.card}>
            <h2>{(ar ? item.doctor?.name_ar : null) || item.doctor?.name || copy("Therapy session", "جلسة علاج")}</h2>
            <span className={s.status}>{uiText(item.status.key)}</span>
            <p><bdi>{item.scheduled.date} · {item.scheduled.time.replace(/^(\d{2})(\d{2})$/, "$1:$2")}</bdi></p>
            <p><bdi>{item.appointment_number}</bdi></p>
            <Link className={s.action} href={prefix + "/appointments/" + item.id}>{uiText("Appointment details")}</Link>
          </article>
        ))}
      </div> : <p className={s.card}>{copy("Your booked therapy sessions will appear here.", "ستظهر جلسات العلاج المحجوزة هنا.")}</p>}
    </main>
  );
}

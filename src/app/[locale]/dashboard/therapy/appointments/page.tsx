import Link from "next/link";
import { ArrowUpRight, CalendarDays, Layers } from "lucide-react";
import { getLocale } from "next-intl/server";
import { allAppointments, startsAt, therapyGroupId, type AppointmentResource } from "@/lib/api/zuwara/appointments";
import { getUiText } from "@/i18n/server-ui-text";
import s from "../therapy-history.module.css";

type Booking = {
  group: string | null;
  sessions: { appointment: AppointmentResource; date: string }[];
};

export default async function TherapyAppointmentsPage() {
  const [locale, appointments, uiText] = await Promise.all([getLocale(), allAppointments("therapy"), getUiText()]);
  const ar = locale === "ar";
  const copy = (en: string, arabic: string) => ar ? arabic : en;
  const prefix = (ar ? "/ar" : "") + "/dashboard";
  const bookings = new Map<string, Booking>();
  for (const appointment of appointments) {
    const group = therapyGroupId(appointment);
    const key = group ?? String(appointment.id);
    const session = { appointment, date: startsAt(appointment) };
    const booking = bookings.get(key);
    if (booking) booking.sessions.push(session);
    else bookings.set(key, { group, sessions: [session] });
  }

  const sortedBookings = Array.from(bookings.values(), (booking) => {
    booking.sessions.sort((a, b) => (a.date || "~").localeCompare(b.date || "~") || a.appointment.id - b.appointment.id);
    return booking;
  }).sort((a, b) => b.sessions[0].date.localeCompare(a.sessions[0].date));

  const when = new Intl.DateTimeFormat(ar ? "ar-SA-u-ca-gregory" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Riyadh" });
  const number = new Intl.NumberFormat(ar ? "ar-SA" : "en");

  return (
    <main className={s.page} dir={ar ? "rtl" : "ltr"}>
      <header className={`${s.hero} ${s.appointmentHero}`}>
        <div>
          <span className={s.appointmentIcon}><CalendarDays size={23} aria-hidden="true" /></span>
          <h1>{copy("My therapy appointments", "مواعيد العلاج")}</h1>
          <p>{copy("Review your therapy bookings and individual sessions.", "راجع حجوزاتك العلاجية والجلسات الفردية.")}</p>
          <Link className={s.action} href={prefix + "/therapy"}>{copy("Browse therapy plans", "تصفح الخطط العلاجية")}</Link>
        </div>
      </header>
      {sortedBookings.length ? (
        <section className={`${s.appointmentList} ${s.bookingList}`} aria-labelledby="therapy-bookings">
          <div className={s.appointmentHeading}>
            <h2 id="therapy-bookings">{copy("Therapy bookings", "حجوزات العلاج")}</h2>
            <span>{number.format(sortedBookings.length)}</span>
          </div>
          <div className={s.tableCard} tabIndex={0} role="region" aria-labelledby="therapy-bookings">
            <table role="table" className={s.historyTable} aria-labelledby="therapy-bookings">
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader" scope="col">{copy("Booking", "الحجز")}</th>
                  <th role="columnheader" scope="col">{copy("First appointment", "الموعد الأول")}</th>
                  <th role="columnheader" scope="col">{uiText("Sessions")}</th>
                  <th role="columnheader" scope="col">{uiText("Status")}</th>
                  <th role="columnheader" scope="col">{copy("Details", "التفاصيل")}</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {sortedBookings.map(({ group, sessions }) => {
                  const { appointment, date } = sessions[0];
                  const packageTotal = group ? sessions.reduce((total, { appointment }) => {
                    const count = appointment.therapy?.total_sessions;
                    return typeof count === "number" && Number.isSafeInteger(count) ? Math.max(total, count) : total;
                  }, sessions.length) : 1;
                  const status = sessions.every(session => session.appointment.status.code === appointment.status.code)
                    ? appointment.status
                    : null;
                  const consultant = (ar ? appointment.doctor?.name_ar : null) || appointment.doctor?.name;
                  return (
                    <tr role="row" key={group ?? appointment.id}>
                      <th role="rowheader" scope="row">
                        <div className={s.bookingName}>
                          <span className={s.appointmentIcon}><Layers size={19} aria-hidden="true" /></span>
                          <div>
                            {consultant || copy("Therapy booking", "حجز علاجي")}
                            <bdi className={s.reference}>{appointment.appointment_number}</bdi>
                          </div>
                        </div>
                      </th>
                      <td role="cell" data-label={copy("First appointment", "الموعد الأول")}>{date ? <time dateTime={date}>{when.format(new Date(date))}</time> : "—"}</td>
                      <td role="cell" data-label={uiText("Sessions")}><span className={s.sessionCount}>{number.format(packageTotal)}</span></td>
                      <td role="cell">
                        <span className={s.status} data-status={status?.code}>
                          {status ? uiText(status.key) : copy("Mixed statuses", "حالات متعددة")}
                        </span>
                      </td>
                      <td role="cell">
                        <Link className={s.action} href={group ? prefix + "/therapy/groups/" + group : prefix + "/appointments/" + appointment.id}>
                          {group ? copy("See all sessions", "عرض جميع الجلسات") : uiText("Appointment details")}
                          <ArrowUpRight size={15} aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <p className={`${s.card} ${s.appointmentEmpty}`}>{copy("Your booked therapy sessions will appear here.", "ستظهر جلسات العلاج المحجوزة هنا.")}</p>
      )}
    </main>
  );
}

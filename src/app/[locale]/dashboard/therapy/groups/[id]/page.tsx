import { Fragment } from "react";
import { ArrowLeft, ArrowUpRight, CalendarDays, Clock3, FileText, MessagesSquare, Wallet } from "lucide-react";
import { getUiText } from "@/i18n/server-ui-text";
import Link from "next/link";
import { getLocale } from "next-intl/server";
import { patientApi } from "@/lib/auth/session";
import { uuid } from "@/lib/api/zuwara/care";
import {
  startsAt,
  validateAppointment,
  type AppointmentResource,
} from "@/lib/api/zuwara/appointments";
import { currency } from "../../../_care/ui";
import { fullDate, number, timeStr } from "../../../appointments/format";
import styles from "../../therapy-history.module.css";
import BookingSuccess from "./BookingSuccess";
import SessionInformationButton from "./SessionInformationButton";
export default async function GroupPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ booked?: string }>;
}) {
  const uiText = await getUiText();
  const { id } = await params,
    locale = await getLocale(),
    ar = locale === "ar",
    prefix = ar ? "/ar" : "";
  const { data } = await patientApi<{
    session_group_id: string;
    sessions: AppointmentResource[];
  }>("/therapy-bookings/" + uuid(id));
  if (data.session_group_id !== id || !Array.isArray(data.sessions))
    throw new Error(uiText("Invalid package."));
  const sessions = data.sessions.map(validateAppointment);
  const { booked } = await searchParams;
  const showSuccess = booked === "1" && data.sessions.length > 0 && data.sessions.every((item) => [0, 1, 2, 5, 6].includes(item.status.code));
  const unpaid = data.sessions.some((item) => item.status.code === 7);
  const copy = (en: string, arabic: string) => ar ? arabic : en;
  return (
    <main className={`${styles.page} ${styles.packagePage}`} dir={ar ? "rtl" : "ltr"}>
      {showSuccess && <BookingSuccess ar={ar} />}
      <Link className={styles.packageBack} href={prefix + "/dashboard/therapy/appointments"}>
        <ArrowLeft size={16} aria-hidden="true" />{copy("My therapy appointments", "مواعيد العلاج")}
      </Link>
      <header className={`${styles.hero} ${styles.packageHero}`}>
        <span className={styles.appointmentIcon}><CalendarDays size={22} aria-hidden="true" /></span>
        <div>
          <h1>{unpaid ? copy("Payment needed", "الدفع مطلوب") : copy("Your therapy package", "باقتك العلاجية")}</h1>
          <p>{uiText("Sessions")} · {number(sessions.length, locale)}</p>
        </div>
      </header>
      <div className={`${styles.tableCard} ${styles.packageTable}`} tabIndex={0} role="region" aria-label={uiText("Sessions")}>
        <table role="table" className={styles.historyTable} aria-label={uiText("Sessions")}>
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader" scope="col">{uiText("Sessions")}</th>
              <th role="columnheader" scope="col">{uiText("Date")}</th>
              <th role="columnheader" scope="col">{uiText("Time")}</th>
              <th role="columnheader" scope="col">{uiText("Consultant")}</th>
              <th role="columnheader" scope="col">{uiText("Status")}</th>
              <th role="columnheader" scope="col">{copy("Details", "التفاصيل")}</th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {sessions.map((session, index) => {
              const date = startsAt(session);
              const appointmentUrl = prefix + "/dashboard/appointments/" + session.id;
              const panelId = "session-info-" + session.id;
              return (
                <Fragment key={session.id}>
                  <tr role="row" id={"session-" + session.id} className={styles.sessionDetail}>
                    <th role="rowheader" scope="row">
                      {copy("Session", "الجلسة")} {number(session.therapy?.session_number ?? index + 1, locale)}
                      <bdi className={styles.reference}>{session.appointment_number}</bdi>
                    </th>
                    <td role="cell" data-label={uiText("Date")}>{fullDate(date, locale)}</td>
                    <td role="cell" data-label={uiText("Time")}>
                      <bdi>{timeStr(date, locale)}</bdi>
                      {session.scheduled.duration_minutes != null && <small>{number(session.scheduled.duration_minutes, locale)} {uiText("min")}</small>}
                    </td>
                    <td role="cell" data-label={uiText("Consultant")}>{(ar ? session.doctor?.name_ar : null) || session.doctor?.name || "—"}</td>
                    <td role="cell"><span className={styles.status} data-status={session.status.code}>{uiText(session.status.key)}</span></td>
                    <td role="cell">
                      <div className={styles.tableActions}>
                        <Link className={styles.action} href={appointmentUrl}>{uiText("Appointment details")}<ArrowUpRight size={15} aria-hidden="true" /></Link>
                        <SessionInformationButton panelId={panelId} label={copy("Session information", "معلومات الجلسة")} />
                        {session.status.code === 7 && <Link className={styles.paymentAction} href={appointmentUrl + "/pay"}>{uiText("Continue package payment")}</Link>}
                      </div>
                    </td>
                  </tr>
                  <tr role="row" id={panelId} className={styles.sessionExtras}>
                    <td role="cell" colSpan={6}>
                      <div className={styles.sessionFacts}>
                        <dl>
                          <div>
                            <dt><Clock3 size={16} aria-hidden="true" />{uiText("End time")}</dt>
                            <dd><bdi>{session.scheduled.end_time?.replace(/^(\d{2})(\d{2})$/, "$1:$2") || "—"}</bdi></dd>
                          </div>
                          <div>
                            <dt><MessagesSquare size={16} aria-hidden="true" />{uiText("Consultation type")}</dt>
                            <dd>{uiText(session.consultation_type)}</dd>
                          </div>
                          <div className={styles.sessionPayable}>
                            <dt><Wallet size={16} aria-hidden="true" />{uiText("Payable")}</dt>
                            <dd>{currency(session.amount.payable_halalas, session.amount.currency, ar)}</dd>
                          </div>
                          {session.problem && <div className={styles.sessionNotes}><dt><FileText size={16} aria-hidden="true" />{uiText("Notes")}</dt><dd>{session.problem}</dd></div>}
                        </dl>
                      </div>
                    </td>
                  </tr>
                </Fragment>
              );
            })}
            {!sessions.length && <tr role="row"><td role="cell" colSpan={6}>{copy("There are no sessions in this booking.", "لا توجد جلسات في هذا الحجز.")}</td></tr>}
          </tbody>
        </table>
      </div>
    </main>
  );
}

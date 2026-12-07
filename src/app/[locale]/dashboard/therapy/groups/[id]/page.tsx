import { getUiText } from "@/i18n/server-ui-text";
import Link from "next/link";
import { getLocale } from "next-intl/server";
import { patientApi } from "@/lib/auth/session";
import { uuid } from "@/lib/api/zuwara/care";
import {
  validateAppointment,
  type AppointmentResource,
} from "@/lib/api/zuwara/appointments";
import { Facts, currency, s } from "../../../_care/ui";
import styles from "../../therapy-history.module.css";
import BookingSuccess from "./BookingSuccess";
export default async function GroupPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ booked?: string }>;
}) {
  const uiText = await getUiText();
  const { id } = await params,
    ar = (await getLocale()) === "ar",
    prefix = ar ? "/ar" : "";
  const { data } = await patientApi<{
    session_group_id: string;
    sessions: AppointmentResource[];
  }>("/therapy-bookings/" + uuid(id));
  if (data.session_group_id !== id || !Array.isArray(data.sessions))
    throw new Error(uiText("Invalid package."));
  data.sessions.forEach(validateAppointment);
  const { booked } = await searchParams;
  const showSuccess = booked === "1" && data.sessions.length > 0 && data.sessions.every((item) => [0, 1, 2, 5, 6].includes(item.status.code));
  const unpaid = data.sessions.some((item) => item.status.code === 7);
  const copy = (en: string, arabic: string) => ar ? arabic : en;
  return (
    <main className={styles.page} dir={ar ? "rtl" : "ltr"}>
      {showSuccess && <BookingSuccess ar={ar} />}
      <header className={styles.hero}>
        <div>
          <h1>{unpaid ? copy("Payment needed", "الدفع مطلوب") : copy("Your therapy package", "باقتك العلاجية")}</h1>
          <p>{uiText("Sessions")} · {data.sessions.length}</p>
        </div>
        <Link className={styles.action} href={prefix + "/dashboard/therapy/appointments"}>{copy("My therapy appointments", "مواعيد العلاج")}</Link>
      </header>
      <div className={styles.cards}>
        {data.sessions.map((session) => (
          <article id={"session-" + session.id} className={`${styles.card} ${styles.sessionDetail}`} key={session.id}>
            <h2>{session.appointment_number}</h2>
            <Facts
              rows={[
                [uiText("Status"), session.status.key],
                [uiText("Date"), session.scheduled.date],
                [uiText("Time"), session.scheduled.time],
                [uiText("End time"), session.scheduled.end_time],
                [uiText("Duration"), session.scheduled.duration_minutes],
                [
                  uiText("Consultant"),
                  ar
                    ? session.doctor?.name_ar || session.doctor?.name
                    : session.doctor?.name,
                ],
                [uiText("Consultation type"), session.consultation_type],
                [
                  uiText("Payable"),
                  currency(
                    session.amount.payable_halalas,
                    session.amount.currency,
                    ar,
                  ),
                ],
                [uiText("Notes"), session.problem],
              ]}
            />
            <Link className={styles.action} href={prefix + "/dashboard/appointments/" + session.id}>
              {uiText("Appointment details")}{" "}</Link>
            {session.status.code === 7 ? (
              <p>
                <Link
                  className={s.button}
                  href={
                    prefix + "/dashboard/appointments/" + session.id + "/pay"
                  }
                >
                  {uiText("Continue package payment")}{" "}</Link>
              </p>
            ) : null}
          </article>
        ))}
      </div>
    </main>
  );
}

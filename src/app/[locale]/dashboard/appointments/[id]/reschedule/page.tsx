import Link from "next/link";
import { ArrowLeft, CalendarClock, CalendarDays, Clock, Hash, Info, Timer } from "lucide-react";
import { getUiText } from "@/i18n/server-ui-text";
import { hasAppointmentStarted, isTherapyAppointment, loadAppointment, startsAt, type AppointmentResource } from "@/lib/api/zuwara/appointments";
import { ZuwaraV2Error } from "@/lib/api/zuwara/v2";
import { numericId } from "@/lib/api/zuwara/care";
import { pendingCareIntent } from "../../../_care/commands";
import { fullDate, number, timeStr } from "../../format";
import RescheduleForm from "./RescheduleForm";
import { loadWalletBalance } from "../../../wallet/balance";
import s from "./reschedule.module.css";

export default async function ReschedulePage({
  params,
}: {
  params: Promise<{ id: string; locale: string }>;
}) {
  const uiText = await getUiText();
  const { id, locale } = await params;
  numericId(id);
  const ar = locale === "ar";
  const appointments = (ar ? "/ar" : "") + "/dashboard/appointments";
  const title = uiText("Request a different appointment time");

  let data: AppointmentResource;
  try {
    data = await loadAppointment(id);
  } catch (error) {
    if (!(error instanceof ZuwaraV2Error)) throw error;
    return (
      <div className={s.page}>
        <Link className={s.back} href={appointments}><ArrowLeft size={16} aria-hidden="true" />{uiText("Back to appointments")}</Link>
        <h1 className={s.errorTitle}>{title}</h1>
        <section className={s.panel}>
          <p>{uiText("This service could not be loaded")}</p>
          {error.requestId && <p>{uiText("Request ID")} <bdi>{error.requestId}</bdi></p>}
        </section>
      </div>
    );
  }

  const pending = await pendingCareIntent("reschedule:" + id);
  const isTherapy = isTherapyAppointment(data);
  const awaitingAcceptance = isTherapy && data.status.code === 0;
  const plan = data.therapy?.plan_id || null;
  const eligible = !awaitingAcceptance && (Boolean(pending) || (isTherapy ? data.status.code === 1 : [0, 1].includes(data.status.code)));
  const scheduled = startsAt(data);
  const appointmentPassed = hasAppointmentStarted(scheduled);
  const canChooseTime = data.doctor && eligible && (pending || (!appointmentPassed && (!isTherapy || plan)));
  const walletBalance = canChooseTime && !pending ? await loadWalletBalance() : null;
  const duration = data.scheduled.duration_minutes;
  const facts = [
    { icon: CalendarDays, label: uiText("Current date"), value: fullDate(scheduled, locale) },
    { icon: Clock, label: uiText("Current time"), value: timeStr(scheduled, locale) },
    { icon: Timer, label: uiText("Current duration"), value: duration ? number(duration, locale) + (ar ? " دقيقة" : " min") : "—" },
    { icon: Hash, label: uiText("Appointment"), value: data.appointment_number },
  ];

  return (
    <div className={s.page}>
      <Link className={s.back} href={appointments + "/" + id}>
        <ArrowLeft size={16} aria-hidden="true" />{ar ? "العودة إلى تفاصيل الموعد" : "Back to appointment"}
      </Link>
      <header className={s.hero}>
        <div className={s.heroIcon}><CalendarClock size={28} aria-hidden="true" /></div>
        <div>
          <h1>{title}</h1>
          <p>{ar ? "يبقى موعدك الحالي كما هو حتى تتم الموافقة على الطلب." : "Your current appointment stays in place until the request is approved."}</p>
        </div>
      </header>
      <section className={s.panel}>
        <div className={s.heading}>
          <h2>{ar ? "موعدك الحالي" : "Current appointment"}</h2>
          {scheduled && <span>{ar ? "توقيت الرياض" : "Riyadh time"}</span>}
        </div>
        <dl className={s.facts}>
          {facts.map(({ icon: Icon, label, value }) => (
            <div key={label}>
              <dt><Icon size={16} aria-hidden="true" />{label}</dt>
              <dd><bdi>{value}</bdi></dd>
            </div>
          ))}
        </dl>
      </section>
      {data.doctor && canChooseTime ? (
        <section className={s.panel}>
          <h2>{ar ? "اختر وقتًا جديدًا" : "Choose a new time"}</h2>
          <p className={s.note}>{ar ? "قد يتطلب الطلب دفع رسوم وموافقة الاستشاري." : "Your request may require payment and consultant approval."}</p>
          <RescheduleForm id={id} doctor={data.doctor.id} plan={plan} duration={duration || 30} pending={pending} walletBalance={walletBalance} />
        </section>
      ) : (
        <section className={s.notice}>
          <Info size={21} aria-hidden="true" />
          <div>
            <h2>{ar ? "إعادة الجدولة غير متاحة" : "Rescheduling unavailable"}</h2>
            <p>{appointmentPassed
              ? (ar ? "انقضى وقت الموعد الأصلي. لا يمكن إعادة جدولة موعد مضى." : "The original appointment time has passed. Past appointments cannot be rescheduled.")
              : awaitingAcceptance
              ? (ar ? "تتوفر إعادة الجدولة بعد قبول الاستشاري لهذه الجلسة." : "Rescheduling becomes available after the consultant accepts this session.")
              : uiText(eligible && data.doctor && isTherapy && !plan ? "Availability could not be loaded." : "This appointment is not currently eligible for a patient reschedule request.")}</p>
          </div>
        </section>
      )}
    </div>
  );
}

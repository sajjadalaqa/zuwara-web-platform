"use client";
import { useUiText } from "@/i18n/use-ui-text";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, Check, Clock3, CreditCard, Wallet } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { useLocale } from "next-intl";
import {
  previewRescheduleAction,
  rescheduleSlotsAction,
  prepareCareAction,
  submitCareAction,
  type CareQuote,
  type PendingIntent,
} from "../../../_care/commands";
import { fullDate, number, timeStr } from "../../format";
import s from "./reschedule.module.css";

function slotTime(value: string, locale: string) {
  const match = /^([01]\d|2[0-3]):?([0-5]\d)$/.exec(value);
  return match ? timeStr("2000-01-01T" + match[1] + ":" + match[2] + ":00+03:00", locale) : value;
}

export default function RescheduleForm({
  id,
  doctor,
  plan,
  duration: initialDuration,
  pending,
  walletBalance,
}: {
  id: string;
  doctor: number;
  plan: number | null;
  duration: number;
  pending: PendingIntent | null;
  walletBalance: { balanceHalalas: number; currency: string } | null;
}) {
  const uiText = useUiText();
  const router = useRouter(),
    locale = useLocale(),
    ar = locale === "ar",
    prefix = ar ? "/ar" : "",
    today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Riyadh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  const [date, setDate] = useState(today),
    [duration, setDuration] = useState(initialDuration),
    [time, setTime] = useState(""),
    [reason, setReason] = useState(""),
    [method, setMethod] = useState<"wallet" | "myfatoorah" | "tamara">(
      "wallet",
    ),
    [slots, setSlots] = useState<string[]>([]),
    [quote, setQuote] = useState<CareQuote | null>(null),
    [busy, setBusy] = useState(false),
    [uncertain, setUncertain] = useState(Boolean(pending)),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true);
  const [resume, setResume] = useState(pending);
  const [confirmation, setConfirmation] = useState<"approved" | "submitted" | null>(null);
  const confirmationDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = confirmationDialog.current;
    if (confirmation && dialog && !dialog.open) dialog.showModal();
  }, [confirmation]);
  const locked = busy || uncertain || Boolean(confirmation),
    token = quote?.token || resume?.token;
  useEffect(() => {
    if (!date) return;
    let active = true;
    rescheduleSlotsAction(Number(id), doctor, plan, duration, date)
      .then((result) => {
        if (!active) return;
        setSlots(result.ok ? result.slots : []);
        if (!result.ok) setError(uiText("Availability could not be loaded."));
      })
      .catch(() => {
        if (active) {
          setSlots([]);
          setError(uiText("Availability could not be loaded."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, doctor, plan, duration, date, uiText]);
  async function preview() {
    setBusy(true);
    setError("");
    try {
      const result = await previewRescheduleAction({
        appointment_id: Number(id),
        date,
        time,
        duration_minutes: duration,
        reason,
        payment_method: method,
      });
      if (result.ok) setQuote(result.quote);
      else if (result.error === "RESCHEDULE_NOT_ALLOWED") {
        setError(ar ? "لا يمكن طلب إعادة جدولة هذه الجلسة." : "This therapy session cannot request rescheduling.");
      } else setError("Preview rejected: " + result.error);
    } catch {
      setError(uiText("Preview could not be loaded."));
    } finally {
      setBusy(false);
    }
  }
  async function submit() {
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      const prepared = await prepareCareAction("reschedule:" + id, token);
      if (!prepared.ok) {
        setError("Request preparation failed: " + prepared.error);
        return;
      }
      const result = await submitCareAction("reschedule:" + id, token);
      if (!result.ok) {
        setUncertain(result.uncertain);
        if (!result.uncertain) {
          setQuote(null);
          setResume(null);
        }
        setError("Request not confirmed: " + result.error);
        return;
      }
      if ("checkout" in result && result.checkout) {
        router.push("/dashboard/checkouts/" + result.checkout);
        return;
      }
      setConfirmation("approved" in result && result.approved ? "approved" : "submitted");
    } catch {
      setUncertain(true);
      setError(
        uiText("Outcome unknown. Retry the same request; do not start a second payment."),
      );
    } finally {
      setBusy(false);
    }
  }
  const methods = [
    { value: "wallet", label: uiText("Wallet"), icon: Wallet },
    ...(!plan ? [
      { value: "myfatoorah", label: ar ? "بطاقة / دفع إلكتروني" : "Card / digital payment", icon: CreditCard },
      { value: "tamara", label: ar ? "الدفع بالتقسيط" : "Pay in instalments", icon: CalendarDays },
    ] as const : []),
  ] as const;
  const formatMoney = (halalas: number, currency: string) =>
    new Intl.NumberFormat(locale, { style: "currency", currency }).format(halalas / 100);
  const requestedDate = date ? fullDate(date + "T12:00:00+03:00", locale) : "—";

  return (
    <div className={s.form}>
      {resume && (
        <p className={s.message}>
          {uiText("An earlier request is pending confirmation. Resume it using the same intent.")}{" "}
          {resume.checkoutId && <Link href={prefix + "/dashboard/checkouts/" + resume.checkoutId}>{uiText("Open existing payment")}</Link>}
        </p>
      )}

      <div className={s.fields}>
        <label><span><CalendarDays size={17} aria-hidden="true" />{uiText("New date")}</span>
          <input type="date" min={today} value={date} disabled={locked} onChange={(event) => {
            setLoading(Boolean(event.target.value));
            setDate(event.target.value);
            setSlots([]);
            setTime("");
            setQuote(null);
            setError("");
          }} />
        </label>
        <label><span><Clock3 size={17} aria-hidden="true" />{uiText("Duration")}</span>
          <select value={duration} disabled={locked || Boolean(plan)} onChange={(event) => {
            setLoading(Boolean(date));
            setDuration(Number(event.target.value));
            setSlots([]);
            setTime("");
            setQuote(null);
            setError("");
          }}>
            {[15, 30, 45, 60].map((minutes) => (
              <option key={minutes} value={minutes}>{number(minutes, locale)} {uiText("minutes")}</option>
            ))}
          </select>
        </label>
      </div>

      <fieldset className={s.slotPanel} disabled={locked}>
        <legend>{ar ? "الأوقات المتاحة" : "Available times"}</legend>
        {!date || loading || !slots.length ? (
          <p className={s.message} role="status">{!date ? (ar ? "اختر تاريخًا لعرض الأوقات المتاحة." : "Choose a date to see available times.") : loading ? (ar ? "جارٍ تحميل الأوقات…" : "Loading available times…") : uiText("No available times returned.")}</p>
        ) : (
          <div className={s.slots}>
            {slots.map((value) => (
              <button key={value} type="button" className={s.slot} aria-pressed={time === value} onClick={() => {
                setTime(value);
                setQuote(null);
                setError("");
              }}>
                <bdi>{slotTime(value, locale)}</bdi>
              </button>
            ))}
          </div>
        )}
      </fieldset>

      <label className={s.reason}><span>{uiText("Reason (up to 500 characters)")}</span>
        <textarea maxLength={500} value={reason} disabled={locked} onChange={(event) => {
          setReason(event.target.value);
          setQuote(null);
        }} />
      </label>

      <fieldset className={s.paymentPanel} disabled={locked}>
        <legend>{uiText("Payment if an upgrade is required")}</legend>
        <div className={s.paymentGrid}>
          {methods.map(({ value, label, icon: Icon }) => (
            <label key={value} className={s.paymentCard}>
              <Icon size={21} aria-hidden="true" />
              <span><strong>{label}</strong>
                {value === "wallet" && (
                  <small>{walletBalance ? (
                    <>{ar ? "الرصيد المتاح" : "Available balance"} <bdi>{formatMoney(walletBalance.balanceHalalas, walletBalance.currency)}</bdi></>
                  ) : (ar ? "الرصيد غير متاح" : "Balance unavailable")}</small>
                )}
              </span>
              <input type="radio" name="reschedule-payment" value={value} checked={method === value} onChange={() => {
                setMethod(value);
                setQuote(null);
              }} />
            </label>
          ))}
        </div>
      </fieldset>

      {error && <p className={s.error} role="alert">{uiText(error)}</p>}

      <button type="button" className={s.primary} disabled={locked || loading || !slots.includes(time) || !reason.trim()} onClick={preview}>
        {busy && !token ? (ar ? "جارٍ التحميل…" : "Loading…") : uiText("Preview change and charge")}<ArrowUpRight size={17} aria-hidden="true" />
      </button>

      {quote && (
        <section className={s.review} aria-live="polite">
          <header className={s.reviewHeader}>
            <div>
              <h3>{ar ? "مراجعة إعادة الجدولة" : "Review your reschedule"}</h3>
              <p>{ar ? "راجع الموعد الجديد قبل إرسال الطلب." : "Check your new appointment time before confirming."}</p>
            </div>
            <div className={s.reviewCharge}>
              <span>{ar ? "الرسوم الإضافية" : "Additional charge"}</span>
              <strong><bdi>{formatMoney(quote.payable, quote.currency)}</bdi></strong>
            </div>
          </header>
          <dl className={s.reviewFacts}>
            <div><dt>{uiText("New date")}</dt><dd>{requestedDate}</dd></div>
            <div><dt>{uiText("Time")}</dt><dd><bdi>{slotTime(time, locale)}</bdi></dd></div>
            <div><dt>{uiText("Duration")}</dt><dd>{number(duration, locale)} {uiText("minutes")}</dd></div>
            {quote.payable > 0 && <div><dt>{uiText("Payment method")}</dt><dd>{methods.find(option => option.value === method)?.label}</dd></div>}
          </dl>
          <p className={s.reviewNote}>{ar ? "لا تحجز هذه المعاينة الموعد المقترح." : "This preview does not reserve the requested time."}</p>
          <button type="button" className={s.primary} disabled={busy || Boolean(confirmation)} onClick={submit}>
            {uncertain ? uiText("Resume original request") : quote.payable > 0 ? uiText("Confirm reschedule request and any required payment") : (ar ? "تأكيد طلب إعادة الجدولة" : "Confirm reschedule request")}
          </button>
        </section>
      )}
      {confirmation && (
        <dialog ref={confirmationDialog} className={s.confirmation} aria-labelledby="reschedule-confirmation-title"
          onClose={() => router.push("/dashboard/rescheduling?appointment_id=" + id)}>
          <div className={s.confirmationIcon}><Check size={29} aria-hidden="true" /></div>
          <h2 id="reschedule-confirmation-title">{confirmation === "approved"
            ? (ar ? "تمت إعادة جدولة موعدك" : "Your appointment has been rescheduled")
            : (ar ? "تم إرسال طلب إعادة الجدولة" : "Reschedule request submitted")}</h2>
          <p>{confirmation === "approved"
            ? (ar ? "يمكنك مراجعة الموعد المحدّث في سجل الطلبات." : "You can review the updated appointment in your reschedule history.")
            : (ar ? "يبقى موعدك الحالي كما هو حتى تتم الموافقة على الطلب." : "Your current appointment stays in place until the request is approved.")}</p>
          <button type="button" className={s.primary} onClick={() => confirmationDialog.current?.close()}>
            {ar ? "عرض الطلب" : "View request"}
          </button>
        </dialog>
      )}
      {!quote && token && (
        <button type="button" className={s.primary} disabled={busy || Boolean(confirmation)} onClick={submit}>{uiText("Resume original request")}</button>
      )}
    </div>
  );
}

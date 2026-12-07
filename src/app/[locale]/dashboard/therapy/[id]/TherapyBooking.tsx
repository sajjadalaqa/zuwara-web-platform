"use client";
import { useUiText } from "@/i18n/use-ui-text";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { useLocale } from "next-intl";
import Link from "next/link";
import type { Plan, PlanDoctor } from "@/lib/api/zuwara/care";
import {
  therapySlotsAction,
  therapySuggestionsAction,
  previewTherapyAction,
  prepareCareAction,
  submitCareAction,
  type CareQuote,
  type PendingIntent,
} from "../../_care/commands";
import base from "../../_care/care.module.css";
import detail from "./detail.module.css";
import { ArrowUpRight, CalendarDays, Check, ChevronDown, Clock3, CreditCard, UserRound, Video, Wallet } from "lucide-react";
const s={...base,...detail};
type SessionTime = { date: string; time: string };
function compactTime(value: string) {
  return value.replace(":", "").slice(0, 4);
}
function displayTime(value: string) {
  const match = /^(\d{2}):?(\d{2})(?::\d{2})?$/.exec(value);
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return value;
  const hour = Number(match[1]);
  return String(hour % 12 || 12).padStart(2, "0") + ":" + match[2] + (hour >= 12 ? " PM" : " AM");
}
export default function TherapyBooking({
  plan,
  doctors,
  pending,
  dependents,
  walletBalance = null,
}: {
  plan: Plan;
  doctors: PlanDoctor[];
  pending: PendingIntent | null;
  dependents: number[];
  walletBalance?: { balanceHalalas: number; currency: string } | null;
}) {
  const uiText = useUiText();
  const ar = useLocale() === "ar",
    router = useRouter(),
    today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Riyadh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  const [doctor, setDoctor] = useState(doctors[0]?.id || 0),
    [duration, setDuration] = useState(
      plan.durations?.[0]?.duration_minutes || 30,
    ),
    [date, setDate] = useState(""),
    [requestedCount, setRequestedCount] = useState<number | null>(null),
    [sessions, setSessions] = useState<SessionTime[]>([]),
    [calendar, setCalendar] = useState<
      {
        date: string;
        is_available: boolean;
        slots: { start_time: string; end_time: string }[];
      }[]
    >([]),
    [loading, setLoading] = useState(false);
  const [problem, setProblem] = useState(""),
    [method, setMethod] = useState<"wallet" | "myfatoorah" | "tamara">(
      "wallet",
    ),
    [quote, setQuote] = useState<CareQuote | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [uncertain, setUncertain] = useState(Boolean(pending));
  const [firstSession, setFirstSession] = useState<SessionTime | null>(null);
  const [suggestionWarning, setSuggestionWarning] = useState<string | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [editing, setEditing] = useState<SessionTime | null>(null);
  const editorDate = useRef<HTMLInputElement>(null);
  const quoteHeading = useRef<HTMLHeadingElement>(null);
  const [draftTime, setDraftTime] = useState("");
  const [patient, setPatient] = useState<number | null>(null);
  const [resume, setResume] = useState(pending);
  const token = quote?.token || resume?.token,
    locked = busy || uncertain;
  const money = (halalas: number, currency: string) => new Intl.NumberFormat(ar ? "ar-SA" : "en-SA", { style: "currency", currency }).format(halalas / 100);
  const maxSessions = Math.min(plan.total_sessions || 20, 20);
  const recommended = plan.recommended_session_count;
  const firstCount = typeof recommended === "number" && Number.isInteger(recommended) && recommended >= 1 && recommended <= maxSessions
    ? recommended
    : 1;
  const sessionNumber = new Intl.NumberFormat(ar ? "ar-SA" : "en");
  const sessionDate = new Intl.DateTimeFormat(ar ? "ar-SA-u-ca-gregory" : "en-GB", { dateStyle: "medium", timeZone: "UTC" });
  const slotLimit = requestedCount ?? maxSessions;
  const pricing = plan.durations?.find((option) => option.duration_minutes === duration);
  const estimatedCount = requestedCount ?? sessions.length;
  const estimatedHalalas = estimatedCount * (pricing?.price_per_session_halalas ?? 0);
  const estimatedSubtotal = estimatedCount > 0 && pricing?.currency === "SAR" &&
    Number.isSafeInteger(estimatedHalalas) && estimatedHalalas >= 0
    ? new Intl.NumberFormat(ar ? "ar-SA" : "en-SA", { style: "currency", currency: "SAR" }).format(estimatedHalalas / 100)
    : null;
  useEffect(() => {
    let active = true;
    if (!doctor || !date) return;
    therapySlotsAction(String(plan.id), String(doctor), duration, date)
      .then((result) => {
        if (!active) return;
        if (result.ok) {
          setCalendar(result.calendar.dates);
          setError("");
        } else {
          setCalendar([]);
          setError(uiText("Therapy availability could not be loaded."));
        }
      })
      .catch(() => {
        if (active) {
          setCalendar([]);
          setError(uiText("Therapy availability could not be loaded."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [plan.id, doctor, duration, date, uiText]);
  useEffect(() => {
    if (!firstSession || !requestedCount || requestedCount < 2 || !doctor || uncertain) return;
    let active = true;
    const first = firstSession;

    void therapySuggestionsAction(plan.id, doctor, duration, requestedCount, first)
      .then((result) => {
        if (!active) return;
        setSessions(result.ok ? result.sessions : [first]);
        setSuggestionWarning(result.ok ? result.warning : null);
      })
      .catch(() => { if (active) setSessions([first]); })
      .finally(() => { if (active) setSuggesting(false); });

    return () => { active = false; };
  }, [doctor, duration, firstSession, plan.id, requestedCount, uncertain]);


  useEffect(() => {
    if (editing) editorDate.current?.focus();
  }, [editing]);

  useEffect(() => {
    if (quote) quoteHeading.current?.focus();
  }, [quote]);

  function resetSchedule() {
    setSessions([]);
    setEditing(null);
    setQuote(null);
    setFirstSession(null);
    setSuggestionWarning(null);
    setDraftTime("");
    setDate("");
    setLoading(false);
    setSuggesting(false);
  }

  function changeRequestedCount(count: number) {
    if (count === requestedCount) return;
    setRequestedCount(count);
    resetSchedule();
  }

  function choose(day: string, time: string) {
    const selected = { date: day, time: compactTime(time) };
    if (!sessions.length && requestedCount !== null && requestedCount > 1) {
      setFirstSession(selected);
      setSuggesting(true);
      return;
    }
    if (sessions.some((item) => item !== editing && item.date === selected.date && item.time === selected.time)) return;
    if (!editing && sessions.length >= slotLimit) return;
    const remaining = sessions.filter((item) => item !== editing);
    setSessions([...remaining, selected].sort((left, right) =>
      (left.date + left.time).localeCompare(right.date + right.time)
    ));
    setEditing(null);
    setQuote(null);
  }

  function editSession(item: SessionTime) {
    if (date !== item.date) {
      setLoading(true);
      setDate(item.date);
    }
    setDraftTime(item.time);
    setEditing(item);
  }

  async function preview() {
    if (suggesting || editing || (requestedCount !== null && sessions.length !== requestedCount)) return;
    setBusy(true);
    setError("");
    try {
      const result = await previewTherapyAction({
        therapy_plan_id: plan.id,
        doctor_id: doctor,
        patient_id: patient,
        duration_minutes: duration,
        consultation_type: "online",
        problem,
        payment_method: method,
        sessions,
      });
      if (result.ok) setQuote(result.quote);
      else if (result.error === "CONSULTATION_UNAVAILABLE") {
        const message = ar
          ? "هذا الاستشاري لا يقدّم جلسات علاج عن بُعد. اختر استشاريًا آخر."
          : "This consultant does not offer online therapy. Choose another consultant.";
        const consultant = ar ? "معرّف الاستشاري" : "Consultant ID";
        const reference = ar ? "معرّف الطلب" : "Request ID";
        setError(`${message} ${consultant} ${doctor}.${result.requestId ? ` ${reference} ${result.requestId}` : ""}`);
      } else setError("Preview failed: " + result.error);
    } catch {
      setError(uiText("The price preview could not be loaded."));
    } finally {
      setBusy(false);
    }
  }
  async function submit() {
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      const prepared = await prepareCareAction("therapy", token);
      if (!prepared.ok) {
        setError("Request preparation failed: " + prepared.error);
        return;
      }
      const result = await submitCareAction("therapy", token);
      if (!result.ok) {
        setUncertain(result.uncertain);
        if (!result.uncertain) {
          setQuote(null);
          setResume(null);
        }
        setError("Booking not confirmed: " + result.error);
        return;
      }
      if ("group" in result && result.group)
        router.push("/dashboard/therapy/groups/" + result.group);
      router.refresh();
    } catch {
      setUncertain(true);
      setError(
        uiText("Outcome unknown. Retry this request or check appointment history before starting a new package."),
      );
    } finally {
      setBusy(false);
    }
  }
  const editorOpen = !suggesting && requestedCount !== null && (editing !== null || sessions.length < requestedCount);
  const availableTimes = !loading && editorOpen
    ? calendar.find((day) => day.date === date && day.is_available)?.slots.filter((slot) =>
        !sessions.some((item) => item !== editing && item.date === date && item.time === compactTime(slot.start_time))
      ) ?? []
    : [];
  const canSaveTime = draftTime !== "" && availableTimes.some((slot) => compactTime(slot.start_time) === draftTime);

  const choosingFirst = sessions.length === 0;
  const editor = (
    <div className={s.sessionEditor}>
      <h4>{editing ? (ar ? "اختر تاريخًا ووقتًا جديدين" : "Choose a new date and time") : choosingFirst ? (ar ? "اختر موعد الجلسة الأولى" : "Choose your first session")
          : (ar ? "أضف موعد الجلسة التالية" : "Add the next session")}</h4>
      {choosingFirst && requestedCount !== null && requestedCount > 1 && (
        <p className={s.editorIntro}>{ar ? "اختر التاريخ والوقت أولًا، وسنقترح مواعيد الجلسات المتبقية." : "Pick a date and time. We will suggest the remaining appointments."}</p>
      )}
      <div className={s.editorFields}>
        <label>
          <span className={s.editorLabel}><CalendarDays size={15} aria-hidden="true" />{ar ? "التاريخ" : "Date"}</span>
          <input
            ref={editorDate}
            type="date"
            min={today}
            value={date}
            disabled={locked}
            onChange={(event) => {
              if (event.target.value === date) return;
              setDraftTime("");
              setLoading(Boolean(event.target.value));
              setDate(event.target.value);
            }}
          />
        </label>
        <fieldset className={s.timeOptions} disabled={locked}>
          <legend className={s.editorLabel}><Clock3 size={15} aria-hidden="true" />{ar ? "الوقت المتاح" : "Available time"}</legend>
          {availableTimes.length > 0 ? (
            <div className={s.timeGrid}>
              {availableTimes.map((slot) => {
                const value = compactTime(slot.start_time);
                return (
                  <button key={value} type="button" aria-pressed={draftTime === value} onClick={() => setDraftTime(value)}>
                    <bdi>{displayTime(slot.start_time)} – {displayTime(slot.end_time)}</bdi>
                  </button>
                );
              })}
            </div>
          ) : (
            <p role="status" className={s.timeHint}>
              {!date ? (ar ? "اختر التاريخ أولًا" : "Choose a date to see available times.")
                : loading ? (ar ? "جارٍ التحقق من توفر المواعيد…" : "Checking availability…")
                  : (ar ? "لا توجد أوقات متاحة. جرّب تاريخًا آخر." : "No times available. Try a different date.")}
            </p>
          )}
        </fieldset>
      </div>
      <div className={s.editorActions}>
        <button type="button" className={s.button} disabled={locked || !canSaveTime} onClick={() => choose(date, draftTime)}>
          {editing ? (ar ? "حفظ التغيير" : "Save change") : choosingFirst && requestedCount !== null && requestedCount > 1
            ? (ar ? "اقتراح المواعيد المتبقية" : "Suggest remaining appointments")
            : (ar ? "إضافة الموعد" : "Add time")}
        </button>
        {editing && <button type="button" onClick={() => setEditing(null)}>{ar ? "إلغاء" : "Cancel"}</button>}
      </div>
    </div>
  );

  function renderQuoteSession(item: NonNullable<CareQuote["sessions"]>[number]) {
    return (
      <li key={item.session_number}>
        <strong>{uiText("Session")} {sessionNumber.format(item.session_number)}</strong>
        <span>{sessionDate.format(new Date(item.date + "T12:00:00Z"))}</span>
        <bdi>{displayTime(item.time)} – {displayTime(item.end_time)}</bdi>
      </li>
    );
  }

  const confirmation = token ? (
    <button type="button" className={s.button} disabled={busy || suggesting || Boolean(editing)} onClick={submit}>
      {uncertain
        ? (ar ? "إعادة محاولة الحجز الأصلي" : "Retry original booking")
        : (ar ? "تأكيد حجز الباقة والدفع" : "Confirm package booking and payment")}
    </button>
  ) : null;

  if (resume && resume!.resourceId !== String(plan.id))
    return (
      <section className={s.card}>
        <p>{uiText("Resolve your earlier therapy request first.")}</p>
        <Link
          href={(ar ? "/ar" : "") + "/dashboard/therapy/" + resume!.resourceId}
        >
          {uiText("Resume request")}{" "}</Link>
      </section>
    );
  return (
    <section className={`${s.card} ${s.bookingCard}`} id="therapy-booking">
      <div className={s.sectionHeading}><div><span className={s.eyebrow}>{ar?"\u062e\u0637\u0648\u062a\u0643 \u0627\u0644\u062a\u0627\u0644\u064a\u0629":"YOUR NEXT STEP"}</span><h2><CalendarDays size={22}/>{uiText("Book therapy sessions")}</h2></div><span className={s.softLabel}><Video size={15}/>{ar?"\u0639\u0646 \u0628\u064f\u0639\u062f":"Online"}</span></div>
      {resume ? (
        <p className={s.notice}>
          {uiText("An earlier request has an unconfirmed outcome. Retry it with the original selections before starting another package.")}{" "}</p>
      ) : null}
      <div className={s.form}>
        <label>
          {uiText("Consultant")}{" "}<select
            disabled={locked}
            value={doctor}
            onChange={(e) => {

              setDoctor(Number(e.target.value));
              resetSchedule();
            }}
          >
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name[ar ? "ar" : "en"] || d.name.en || d.name.ar}
              </option>
            ))}
          </select>
        </label>
        <label>
          {uiText("Duration")}{" "}<select
            disabled={locked}
            value={duration}
            onChange={(e) => {

              setDuration(Number(e.target.value));
              resetSchedule();
            }}
          >
            {plan.durations?.map((d) => (
              <option key={d.duration_minutes} value={d.duration_minutes}>
                {d.duration_minutes} {uiText("minutes")}{" "}</option>
            ))}
          </select>
        </label>
        <div className={s.sessionPicker}>
          <span id="therapy-session-count">{uiText("Sessions")}</span>
          <div className={s.sessionChoices} role="group" aria-labelledby="therapy-session-count">
            {Array.from({ length: maxSessions - firstCount + 1 }, (_, index) => index + firstCount).map((count) => (
              <button
                type="button"
                key={count}
                disabled={locked || !doctor}
                aria-pressed={requestedCount === count}
                data-recommended={recommended === count || undefined}
                onClick={() => changeRequestedCount(count)}
              >
                <span>{uiText("Session")} {sessionNumber.format(count)}</span>
                {recommended === count && (
                  <span className={s.hot}>{ar ? "موصى بها" : "Hot"}</span>
                )}
              </button>
            ))}
          </div>
        </div>
        {estimatedSubtotal !== null && (
          <p className={s.estimate} role="status">
            <span>{ar ? "المجموع التقديري قبل الضريبة" : "Estimated subtotal before tax"}</span>
            <strong>{estimatedSubtotal}</strong>
          </p>
        )}
        <div className={s.sessionReview}>
          <div className={s.reviewHeader}>
            <h3><CalendarDays size={20} aria-hidden="true" />{ar ? "مواعيد جلساتك" : "Your session times"}</h3>
            <span className={s.timeZone}><Clock3 size={14} aria-hidden="true" />{ar ? "توقيت الرياض" : "Riyadh time"}</span>
          </div>
          {requestedCount !== null && (
            <div className={s.reviewProgress} role="status">
              <span>{sessions.length === requestedCount && <Check size={16} aria-hidden="true" />}
                {sessions.length === requestedCount ? (ar ? "المواعيد جاهزة للمراجعة" : "Ready to review") : (ar ? "المواعيد المحددة" : "Times selected")}
              </span>
              <strong>{sessionNumber.format(sessions.length)} / {sessionNumber.format(requestedCount)}</strong>
              <div
                className={s.progressTrack}
                role="progressbar"
                aria-label={ar ? "المواعيد المحددة" : "Times selected"}
                aria-valuemin={0}
                aria-valuemax={requestedCount}
                aria-valuenow={sessions.length}
              >
                <div className={s.progressFill} style={{ inlineSize: `${(sessions.length / requestedCount) * 100}%` }} />
              </div>
            </div>
          )}
          {suggesting ? (
            <p role="status">{ar ? "جارٍ اقتراح مواعيد الجلسات المتبقية…" : "Finding times for the remaining sessions…"}</p>
          ) : (
            <>
              {requestedCount === null && <p>{ar ? "اختر عدد الجلسات للبدء." : "Choose how many sessions to book."}</p>}
              {suggestionWarning && requestedCount !== null && sessions.length < requestedCount && (
                <p className={s.notice} role="status">{suggestionWarning}</p>
              )}
              {sessions.length > 0 && (
                <ol>
                  {sessions.map((item, index) => (
                    <li key={item.date + item.time}>
                      <div className={s.sessionRow}>
                      <span><strong>{uiText("Session")} {sessionNumber.format(index + 1)}</strong><br />
                        {sessionDate.format(new Date(item.date + "T12:00:00Z"))} · <bdi>{displayTime(item.time)}</bdi>
                      </span>
                      <button type="button" disabled={locked} onClick={() => editSession(item)}
                        aria-label={(ar ? "تغيير موعد الجلسة " : "Change time for session ") + sessionNumber.format(index + 1)}>
                        {ar ? "تعديل الموعد" : "Edit date or time"}
                      </button>
                      </div>
                      {editing === item && editor}
                    </li>
                  ))}
                </ol>
              )}
              {editorOpen && !editing && editor}
            </>
          )}
        </div>
        <fieldset className={s.patientPanel} disabled={locked}>
          <legend><UserRound size={17} aria-hidden="true" />{ar ? "بيانات المريض" : "Patient details"}</legend>
          <label>
            {uiText("Patient")}
            <select
              value={patient ?? ""}
              onChange={(event) => {
                setPatient(event.target.value ? Number(event.target.value) : null);
                setQuote(null);
              }}
            >
              <option value="">{uiText("Myself")}</option>
              {dependents.map((id) => (
                <option key={id} value={id}>{uiText("Saved patient #")}{id}</option>
              ))}
            </select>
          </label>
          <label>
            {uiText("Notes (up to 500 characters)")}
            <textarea
              maxLength={500}
              value={problem}
              onChange={(event) => {
                setProblem(event.target.value);
                setQuote(null);
              }}
            />
          </label>
        </fieldset>
        <div className={s.paymentPanel}>
          <fieldset disabled={locked}>
            <legend><CreditCard size={18} aria-hidden="true" />{uiText("Payment")}</legend>
            <div className={s.paymentChoices}>
              {[
                { value: "wallet", label: uiText("Wallet"), Icon: Wallet },
                { value: "myfatoorah", label: "MyFatoorah", Icon: CreditCard },
                { value: "tamara", label: "Tamara", Icon: CalendarDays },
              ].map(({ value, label, Icon }) => (
                <label key={value} className={s.paymentChoice}>
                  <input
                    type="radio"
                    name="therapy-payment"
                    value={value}
                    checked={method === value}
                    onChange={() => {
                      setMethod(value as typeof method);
                      setQuote(null);
                    }}
                  />
                  <Icon size={19} aria-hidden="true" />
                  <span className={s.paymentLabel}>
                    {label}
                    {value === "wallet" && (
                      <small className={s.walletBalance}>
                        {walletBalance ? <>{ar ? "الرصيد المتاح" : "Available balance"} <bdi>{money(walletBalance.balanceHalalas, walletBalance.currency)}</bdi></>
                          : (ar ? "الرصيد غير متاح" : "Balance unavailable")}
                      </small>
                    )}
                  </span>
                  <Check size={15} className={s.paymentCheck} aria-hidden="true" />
                </label>
              ))}
            </div>
          </fieldset>
          <button
            type="button"
            className={s.button}
            disabled={locked || suggesting || Boolean(editing) || !doctor || !sessions.length || !problem.trim() || (requestedCount !== null && sessions.length !== requestedCount)}
            onClick={preview}
          >
            {uiText("Preview package price")}<ArrowUpRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      {quote && (
        <section className={s.quoteCard} aria-labelledby="therapy-quote-title">
          <header className={s.quoteHeader}>
            <CreditCard size={22} aria-hidden="true" />
            <h3 id="therapy-quote-title" tabIndex={-1} ref={quoteHeading}>{ar ? "مراجعة سعر الباقة" : "Review package price"}</h3>
          </header>
          <div className={s.quoteBody}>
            <div className={s.quoteReceipt}>
              <div className={s.quoteTotal}>
                <span>{ar ? "المبلغ الإجمالي" : "Total to pay"}</span>
                <bdi>{money(quote.payable, quote.currency)}</bdi>
              </div>
              <dl className={s.quoteBreakdown}>
                <div><dt>{ar ? "سعر الجلسات" : "Session charges"}</dt><dd><bdi>{money(quote.service, quote.currency)}</bdi></dd></div>
                <div><dt>{ar ? "الضريبة" : "Tax"}</dt><dd><bdi>{money(quote.tax, quote.currency)}</bdi></dd></div>
                <div><dt>{uiText("Payment")}</dt><dd>{method === "wallet" ? uiText("Wallet") : method === "myfatoorah" ? "MyFatoorah" : "Tamara"}</dd></div>
              </dl>
            </div>
            {!!quote.sessions?.length && (
              <div className={s.quoteSchedule}>
                <h4><CalendarDays size={17} aria-hidden="true" />{ar ? "مواعيد الباقة" : "Package schedule"}</h4>
                <ol>{quote.sessions.slice(0, 3).map(renderQuoteSession)}</ol>
                {quote.sessions.length > 3 && (
                  <details className={s.quoteMore}>
                    <summary>{ar ? "الجلسات المتبقية" : "Remaining sessions"} <span>{sessionNumber.format(quote.sessions.length - 3)}</span><ChevronDown size={16} aria-hidden="true" /></summary>
                    <ol start={4}>{quote.sessions.slice(3).map(renderQuoteSession)}</ol>
                  </details>
                )}
              </div>
            )}
          </div>
          <footer className={s.quoteFooter}>
            <p><Clock3 size={15} aria-hidden="true" />{uiText("Slots are not reserved by this preview.")}</p>
            {confirmation}
          </footer>
        </section>
      )}
      {!quote && confirmation}
      {error ? (
        <p className={s.error} role="alert">
          {uiText(error)}
        </p>
      ) : null}
    </section>
  );
}

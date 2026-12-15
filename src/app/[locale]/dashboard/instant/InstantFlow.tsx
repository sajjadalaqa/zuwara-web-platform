"use client";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Script from "next/script";
import { myFatoorahPaymentId } from "@/lib/payments/myfatoorah";
import { Zap, Users, UserRound, ShieldCheck, Clock3, History, RefreshCw, ArrowUpRight, CalendarCheck2, Wallet, CreditCard, Search, ListFilter, ChevronDown } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { V2Envelope } from "@/lib/api/zuwara/v2";
import type { InstantRequest, InstantSettings, InstantInput, InstantType, PaymentMethod, HistoryCard, Pricing, InstantCheckout } from "@/lib/api/zuwara/instant";
import type { ZuwaraCategory } from "@/lib/api/zuwara/types";
import type { InterestField } from "@/lib/api/zuwara/interest-fields";
import { instantErrorMessage } from "@/lib/api/zuwara/instant-errors";
import { statusAction, historyAction, previewAction, createAction, payAction, cancelAction, checkoutAction, interestsAction } from "./actions";
import s from "./instant.module.css";
import paymentStyles from "@/app/[locale]/healthcare/consultants/[slug]/book/consultation-booking.module.css";
import ConsultantSelect from "./ConsultantSelect";
const terminal = new Set(["accepted", "declined_all", "expired", "cancelled"]);
type Operation = { name: "create" | "pay" | "cancel"; type: InstantType; input: InstantInput; uuid?: string; key: string };
export default function InstantFlow({ locale, identity, settings, initial, history: initialHistory, categories, consultants, dependents, selectedDoctor, cardEnabled, walletBalance = null, initialInterests = null }: {
  locale: string; identity: string; settings: InstantSettings; initial: V2Envelope<InstantRequest | null>; history: V2Envelope<HistoryCard[]>;
  walletBalance?: { balanceHalalas: number; currency: string } | null;
  initialInterests?: InterestField[] | null;
  categories: ZuwaraCategory[]; consultants: { id: number; name: string }[]; dependents: { id: number; name: string }[]; selectedDoctor: string; cardEnabled: boolean;
}) {
  const ar = locale === "ar", t = (en: string, arabic: string) => ar ? arabic : en;
  const [response, setResponse] = useState(initial), [history, setHistory] = useState(initialHistory);
  const [type, setType] = useState<InstantType>(selectedDoctor ? "private" : "public");
  const [doctor, setDoctor] = useState(selectedDoctor), [duration, setDuration] = useState(String(settings.durations[0]?.id ?? ""));
  const [communication, setCommunication] = useState<"video" | "audio" | "chat">("video");
  const [problem, setProblem] = useState(""), [category, setCategory] = useState("");
  const [patient, setPatient] = useState("");
  const [gender, setGender] = useState<"male" | "female" | "both">("both"), [interests, setInterests] = useState<number[]>([]);
  const [interestCatalog, setInterestCatalog] = useState<{ category: string; data: InterestField[] | null; loading: boolean }>({ category: "", data: initialInterests, loading: false });
  const [interestSearch, setInterestSearch] = useState("");
  const interestSequence = useRef(0);
  const interestOptions = interestCatalog.category === category ? interestCatalog.data ?? [] : [];
  const interestMatches = interestOptions.filter(row => [row.title, row.title_ar ?? ""].some(title => title.toLocaleLowerCase().includes(interestSearch.trim().toLocaleLowerCase())));
  const [method, setMethod] = useState<PaymentMethod>("wallet"), [quote, setQuote] = useState<{ fingerprint: string; pricing: Pricing } | null>(null);
  const [error, setError] = useState(""), [busy, setBusy] = useState(false), [, startTransition] = useTransition(), [pending, setPending] = useState<Operation | null>(null);
  const [errorReference, setErrorReference] = useState<{ code: string; requestId?: string } | null>(null);
  const [clock, setClock] = useState({ remaining: initial.data?.seconds_remaining ?? 0, received: 0 });
  const [seconds, setSeconds] = useState(initial.data?.seconds_remaining ?? 0);
  const [checkout, setCheckout] = useState<InstantCheckout | null>(initial.data?.checkout ?? null), [sessionId, setSessionId] = useState<string | null>(null);
  const [sdkReady, setSdkReady] = useState(false);
  const [paymentReview, setPaymentReview] = useState(false);
  const initialized = useRef<string | null>(null), operation = useRef(false), polling = useRef(false);
  const request = response.data, uuid = request?.request_uuid, storage = "zuwara-instant-operation:" + identity;
  const input: InstantInput = { duration_id: Number(duration), consultation_type: "online", communication_type: communication, problem, payment_method: method, ...(patient ? { patient_id: Number(patient) } : {}),
    ...(type === "private" ? { doctor_id: Number(doctor) } : { gender_preference: gender, ...(interests.length ? { interests } : {}), ...(category ? { category_id: Number(category) } : {}) }) };
  const fingerprint = JSON.stringify({ type, input });
  function changeCategory(value: string) {
    const sequence = ++interestSequence.current;
    setCategory(value); setInterests([]); setInterestSearch(""); setQuote(null);
    setInterestCatalog({ category: value, data: null, loading: true });
    startTransition(async () => {
      try {
        const result = await interestsAction(value ? Number(value) : undefined);
        if (sequence === interestSequence.current) setInterestCatalog({ category: value, data: result.ok ? result.value : null, loading: false });
      } catch { if (sequence === interestSequence.current) setInterestCatalog({ category: value, data: null, loading: false }); }
    });
  }
  const apply = useCallback((value: V2Envelope<InstantRequest | null>) => {
    setResponse(value); setCheckout(value.data?.checkout ?? null);
    const row = value.data;
    const unresolvedPayment = sessionStorage.getItem(storage + ":payment-review");
    if (row && unresolvedPayment === row.checkout?.checkout_id && (row.checkout?.paid || ["failed", "expired"].includes(row.checkout?.status ?? ""))) sessionStorage.removeItem(storage + ":payment-review");
    setPaymentReview(Boolean(row?.checkout && sessionStorage.getItem(storage + ":payment-review") === row.checkout.checkout_id));
    if (row) sessionStorage.setItem(storage + ":request", JSON.stringify({ uuid: row.request_uuid, checkoutId: row.checkout?.checkout_id ?? null }));
    else sessionStorage.removeItem(storage + ":request");
    const remaining = row?.timer_expires_at ? Math.max(0, Math.min(row.seconds_remaining, (Date.parse(row.timer_expires_at) - Date.parse(row.server_time)) / 1000)) : 0;
    setClock({ remaining, received: performance.now() });
  }, [storage]);
  const fail = useCallback((result: { code: string; requestId?: string }, requestType?: InstantType) => { setError(instantErrorMessage(result.code, locale, requestType)); setErrorReference(result); }, [locale]);
  const refresh = useCallback(async () => {
    const result = await statusAction(uuid);
    if (result.ok) apply(result.value);
    else { setError(instantErrorMessage(result.code, locale)); setErrorReference(result); }
  }, [uuid, apply, locale]);
  useEffect(() => {
    let disposed = false;
    const timer = setTimeout(async () => {
      const saved = sessionStorage.getItem(storage);
      setPaymentReview(Boolean(initial.data?.checkout && sessionStorage.getItem(storage + ":payment-review") === initial.data.checkout.checkout_id));
      if (saved) { try { setPending(JSON.parse(saved)); } catch { setError("Unable to recover the previous operation. Contact support."); } }
      setClock({ remaining: initial.data?.seconds_remaining ?? 0, received: performance.now() });
      if (initial.data) sessionStorage.setItem(storage + ":request", JSON.stringify({ uuid: initial.data.request_uuid, checkoutId: initial.data.checkout?.checkout_id ?? null }));
      else {
        const reference = sessionStorage.getItem(storage + ":request");
        if (reference) {
          try {
            const result = await statusAction(JSON.parse(reference).uuid);
            if (disposed) return;
            if (result.ok) { apply(result.value); if (result.value.data) window.history.replaceState(null, "", "?request=" + result.value.data.request_uuid); }
            else if (result.status === 404) sessionStorage.removeItem(storage + ":request");
            else fail(result);
          } catch { if (!disposed) setError("Unable to recover the request. Refresh status or contact support."); }
        }
      }
    }, 0);
    return () => { disposed = true; clearTimeout(timer); };
  }, [storage, initial, apply, fail]);
  useEffect(() => {
    const poll = () => {
      if (document.hidden || operation.current || polling.current) return;
      polling.current = true;
      startTransition(async () => { try { await refresh(); } catch { /* Keep the current screen and retry on the next check. */ } finally { polling.current = false; } });
    };
    const timer = uuid && !terminal.has(request?.request_status ?? "") ? setInterval(poll, 5000) : undefined;
    document.addEventListener("visibilitychange", poll); window.addEventListener("online", poll); window.addEventListener("focus", poll);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", poll); window.removeEventListener("online", poll); window.removeEventListener("focus", poll); };
  }, [refresh, uuid, request?.request_status]);
  useEffect(() => {
    const tick = () => setSeconds(Math.max(0, Math.ceil(clock.remaining - (performance.now() - clock.received) / 1000)));
    const timer = setInterval(tick, 1000); return () => clearInterval(timer);
  }, [clock]);
  useEffect(() => { if (request?.timer_type && seconds === 0) startTransition(async () => { await refresh(); }); }, [seconds, request?.timer_type, refresh]);
  function run(work: () => Promise<void>) {
    if (operation.current) return;
    operation.current = true; setBusy(true); setError(""); setErrorReference(null);
    startTransition(async () => { try { await work(); } catch { setError(t("The outcome is unknown. Refresh the request before trying again.", "النتيجة غير مؤكدة. حدّث حالة الطلب قبل المحاولة مجدداً.")); } finally { operation.current = false; setBusy(false); } });
  }
  async function command(name: Operation["name"], retry?: Operation) {
    if (pending && !retry) return;
    const op = retry ?? { name, type, input, uuid, key: "instant-" + crypto.randomUUID() };
    sessionStorage.setItem(storage, JSON.stringify(op)); setPending(op);
    const result = op.name === "create" ? await createAction(op.type, op.input, op.key) : op.name === "pay" ? await payAction(op.uuid!, op.input, op.key) : await cancelAction(op.uuid!, op.key);
    if (!result.ok) {
      fail(result, op.type); await refresh();
      // Only definitive rejections permit a new operation. Unknown financial outcomes retain the original key.
      if ([400, 403, 404, 422].includes(result.status ?? 0) || ["INSTANT_UNAVAILABLE", "NO_INSTANT_CONSULTANTS", "INSUFFICIENT_WALLET", "INSTANT_ATTEMPT_LIMIT", "INSTANT_V2_DISABLED", "COUPON_UNAVAILABLE", "CONTRACT_BOOKING_REQUIRED"].includes(result.code)) { sessionStorage.removeItem(storage); setPending(null); }
      return;
    }
    apply(result.value); sessionStorage.removeItem(storage); setPending(null);
    const rows = await historyAction(1); if (rows.ok) setHistory(rows.value);
    window.history.replaceState(null, "", "?request=" + result.value.data.request_uuid);
  }
  async function checkoutCommand(command?: "session" | "confirm", paymentId?: string) {
    if (!request?.checkout) return;
    if (command === "confirm" && request.checkout.gateway === "myfatoorah") {
      const key = storage + ":payment-reference:" + request.checkout.checkout_id;
      const reference = paymentId ?? sessionStorage.getItem(key) ?? undefined;
      if (!reference || !/^[A-Za-z0-9_-]{1,200}$/.test(reference)) {
        setError(t("No payment reference is available. Refresh status or contact support; do not pay again.", "مرجع الدفع غير متاح. حدّث الحالة أو تواصل مع الدعم ولا تدفع مجدداً."));
        return;
      }
      paymentId = reference;
      sessionStorage.setItem(key, reference);
    }
    if (command === "confirm") { sessionStorage.setItem(storage + ":payment-review", request.checkout.checkout_id); setPaymentReview(true); }
    const result = await checkoutAction(request.request_uuid, request.checkout.checkout_id, command, paymentId);
    if (!result.ok) { fail(result); await refresh(); return; }
    setCheckout(result.value.data);
    if (command === "session") setSessionId(result.value.data.session_id);
    await refresh();
  }
  useEffect(() => {
    if (!sessionId || !sdkReady || !window.myfatoorah || initialized.current === sessionId) return;
    initialized.current = sessionId;
    window.myfatoorah.init({ sessionId, containerId: "instant-payment", shouldHandlePaymentUrl: true, callback: result => {
      const reference = myFatoorahPaymentId(result, sessionId, (checkout ?? request?.checkout)?.checkout_id);
      if (reference) run(() => checkoutCommand("confirm", reference));
      else setError(t("Refresh payment status to verify the gateway result.", "حدّث حالة الدفع للتحقق من نتيجة بوابة الدفع."));
    } });
  });
  const currentCheckout = checkout ?? request?.checkout;
  const canResume = currentCheckout && !paymentReview && !currentCheckout.paid && currentCheckout.status === "pending";
  const states: Record<string, string> = ar ? { pending_payment: "بانتظار الدفع", pending: "بانتظار رد الاستشاري", accepted_awaiting_payment: "وافق الاستشاري — أكمل الدفع", accepted: "تم تأكيد الموعد", declined_all: "لم يقبل الاستشاريون الطلب", expired: "انتهت المهلة", cancelled: "تم إلغاء الطلب" } : { pending_payment: "Awaiting payment", pending: "Waiting for a consultant", accepted_awaiting_payment: "Consultant accepted — payment required", accepted: "Appointment confirmed", declined_all: "No consultant accepted", expired: "Request expired", cancelled: "Request cancelled" };
  return <div className={s.page} dir={ar ? "rtl" : "ltr"}>
    <header className={s.hero}>
      <div className={s.heroCopy}><span className={s.eyebrow}><Zap size={15} />{t("CARE WHEN YOU NEED IT", "الرعاية وقت حاجتك")}</span><h1>{t("Your next step to feeling better.", "خطوتك القادمة نحو صحة أفضل.")}</h1><p>{t("Connect with an available consultant, or send a request to someone you trust.", "تواصل مع استشاري متاح، أو أرسل طلباً إلى استشاري تثق به.")}</p><span className={s.heroBadge}><ShieldCheck size={15} />{t("Secure online consultations", "استشارات آمنة عبر الإنترنت")}</span></div>
      <span className={s.heroSymbol} aria-hidden="true"><Zap size={54} strokeWidth={1.4} /></span>
    </header>
    <div className={s.pageHead}><div><h2>{t("Instant consultations", "الاستشارات الفورية")}</h2><p>{t("Choose your care. Review your price. We’ll guide you from there.", "اختر استشارتك وراجع السعر، وسنرشدك للخطوة التالية.")}</p></div><button className={s.refresh} disabled={busy} onClick={() => run(refresh)}><RefreshCw size={15} className={busy ? s.spinning : undefined} />{t("Refresh status", "تحديث الحالة")}</button></div>
    {error && <div className={s.error} role="alert"><p>{error}</p>{errorReference && <details className={s.errorDetails}><summary>{t("Details for support", "تفاصيل للدعم")}</summary><p dir="ltr">{errorReference.code}{errorReference.requestId ? " · " + errorReference.requestId : ""}</p></details>}</div>}
    {pending && <section className={s.card}><p>{t("An earlier operation needs recovery. Check its status or retry the same operation. Contact support if review is required.", "تحتاج عملية سابقة إلى استعادة. تحقق من حالتها أو أعد العملية نفسها. تواصل مع الدعم إذا لزمت المراجعة.")}</p><div className={s.actions}><button disabled={busy} onClick={() => run(() => command(pending.name, pending))}>{t("Recover same operation", "استعادة العملية نفسها")}</button></div></section>}
    {request && <section className={s.card}>
      <div className={s.sectionHead}><span className={s.sectionIcon}>{request.request_status === "accepted" ? <CalendarCheck2 size={23} /> : <Clock3 size={23} />}</span><div><span className={s.overline}>{t("YOUR REQUEST", "طلبك")}</span><h2>{states[request.request_status] ?? request.request_status}</h2></div><span className={s.statusBadge} data-status={request.request_status}>{request.type === "private" ? t("Private", "خاص") : t("Public", "عام")}</span></div>
      <dl className={s.facts}><dt>{t("Request", "الطلب")}</dt><dd>{request.request_uuid}</dd><dt>{t("Duration", "المدة")}</dt><dd>{request.duration_minutes} {t("minutes", "دقيقة")}</dd><dt>{t("Payment verified", "تم التحقق من الدفع")}</dt><dd>{request.paid ? t("Yes", "نعم") : t("No", "لا")}</dd><dt>{t("Refund status", "حالة الاسترداد")}</dt><dd>{request.refund_status}</dd><dt>{t("Attempts", "المحاولات")}</dt><dd>{request.attempts_used} / {request.max_attempts}</dd></dl>
      {request.timer_type && <div className={s.countdown}><Clock3 size={23} /><div><span>{request.timer_type === "payment" ? t("Time to pay", "مهلة الدفع") : t("Consultant response", "رد الاستشاري")}</span><p>{t("Your status updates automatically.", "يتم تحديث حالة طلبك تلقائياً.")}</p></div><strong role="timer" dir="ltr">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</strong></div>}
      {request.refund_status === "manual_review_required" && <p role="alert">{t("Contact support for payment/refund review. A gateway refund is not automatic.", "تواصل مع الدعم لمراجعة الدفع أو الاسترداد. استرداد بوابة الدفع ليس تلقائياً.")}</p>}
      {request.pricing_summary && <Price pricing={request.pricing_summary} ar={ar} />}
      <div className={s.actions}>
        {request.request_status === "accepted" && request.appointment_id && <Link href={"/dashboard/appointments/" + request.appointment_id}>{t("Open appointment", "فتح الموعد")}</Link>}
        {request.can_cancel && <button disabled={busy || Boolean(pending)} onClick={() => run(() => command("cancel"))}>{t("Cancel request", "إلغاء الطلب")}</button>}
      </div>
      {request.can_pay && !request.checkout && <div className={s.actions}><PaymentSelect method={method} change={setMethod} ar={ar} cardEnabled={cardEnabled} walletBalance={walletBalance} disabled={busy || Boolean(pending)} /><button disabled={busy || Boolean(pending)} onClick={() => run(() => command("pay"))}>{t("Pay for accepted request", "دفع الطلب المقبول")}</button></div>}
      {currentCheckout && <section><h3>{t("Payment", "الدفع")}: {currentCheckout.status}</h3><p>{currentCheckout.amount} {currentCheckout.currency}</p><div className={s.actions}>
        {canResume && currentCheckout.gateway === "tamara" && <button disabled={busy} onClick={() => run(async () => { const result = await checkoutAction(request.request_uuid, currentCheckout.checkout_id); if (!result.ok) { fail(result); return; } setCheckout(result.value.data); if (result.value.data.status === "pending" && !result.value.data.paid && result.value.data.checkout_url) window.location.assign(result.value.data.checkout_url); })}>{t("Continue instalment payment", "متابعة الدفع بالتقسيط")}</button>}
        {canResume && currentCheckout.gateway === "myfatoorah" && cardEnabled && <button disabled={busy || Boolean(sessionId)} onClick={() => run(() => checkoutCommand("session"))}>{t("Open secure payment", "فتح الدفع الآمن")}</button>}
        <button disabled={busy} onClick={() => run(() => checkoutCommand())}>{t("Refresh payment", "تحديث الدفع")}</button>
        {!currentCheckout.paid && <button disabled={busy} onClick={() => run(() => checkoutCommand("confirm"))}>{t("Verify payment", "التحقق من الدفع")}</button>}
      </div>{paymentReview && <p role="status">{t("Payment verification is pending. Refresh status or contact support before paying again.", "التحقق من الدفع قيد الانتظار. حدّث الحالة أو تواصل مع الدعم قبل الدفع مجدداً.")}</p>}<div id="instant-payment" hidden={paymentReview || currentCheckout.paid} />{sessionId && <Script src="https://sa.myfatoorah.com/sessions/v1/session.js" onReady={() => setSdkReady(true)} onError={() => setError(t("Unable to load the payment form.", "تعذر تحميل نموذج الدفع."))} />}
      </section>}
    </section>}
    {!request && settings.enabled && <section className={s.card}><div className={s.sectionHead}><span className={s.sectionIcon}><Zap size={23} /></span><div><h2>{t("New instant request", "طلب فوري جديد")}</h2><p>{t("A few details to find the right care for you.", "تفاصيل بسيطة تساعدنا في تقديم الرعاية المناسبة لك.")}</p></div><span className={s.stepBadge}>{t("Online care", "رعاية عن بُعد")}</span></div>
      <ol className={s.steps} aria-label={t("Booking steps", "خطوات الحجز")}><li className={s.currentStep}><b>1</b>{t("Consultation details", "تفاصيل الاستشارة")}</li><li className={quote?.fingerprint === fingerprint ? s.currentStep : undefined}><b>2</b>{t("Review price", "مراجعة السعر")}</li><li><b>3</b>{t("Send your request", "إرسال الطلب")}</li></ol>
      <form onChange={() => { setError(""); setErrorReference(null); }} onSubmit={event => { event.preventDefault(); run(async () => { const result = await previewAction(type, input); if (result.ok) setQuote({ fingerprint, pricing: result.value.data.pricing_summary }); else { setQuote(null); fail(result, type); } }); }}>
      <fieldset disabled={busy || Boolean(pending)} className={s.form} style={{ border: 0, padding: 0 }}>
        <fieldset className={`${s.typeChoice} ${s.wide}`}><legend>{t("Choose your instant consultation type", "اختر نوع الاستشارة الفورية")}</legend><div className={s.typeGrid}>{(["public", "private"] as const).map(option => <label key={option} className={`${s.typeOption} ${type === option ? s.typeSelected : ""}`}><input type="radio" name="instant-type" value={option} checked={type === option} onChange={() => setType(option)} /><span className={s.typeIcon}>{option === "public" ? <Users size={22} /> : <UserRound size={22} />}</span><span><strong>{option === "public" ? t("Public instant consultation", "استشارة فورية عامة") : t("Private instant consultation", "استشارة فورية خاصة")}</strong><small>{option === "public" ? t("We match you with an eligible consultant. Payment is required before matching.", "نبحث لك عن استشاري مؤهل. يتم الدفع قبل البحث عن استشاري.") : t("You select one consultant. Send a request and pay only after they accept.", "اختر استشارياً محدداً. أرسل الطلب وادفع فقط بعد موافقته.")}</small></span><span className={s.radioMark} aria-hidden="true" /></label>)}</div></fieldset>
        <label>{t("Patient", "المريض")}<select value={patient} onChange={event => setPatient(event.target.value)}><option value="">{t("Myself", "نفسي")}</option>{dependents.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
        {type === "private" && <ConsultantSelect options={consultants} value={doctor} onChange={setDoctor} ar={ar} disabled={busy || Boolean(pending)} />}
        {type === "private" && <label>{t("Duration", "المدة")}<select required value={duration} onChange={event => setDuration(event.target.value)}>{settings.durations.map(row => <option key={row.id} value={row.id}>{row.minutes} {t("minutes", "دقيقة")} · {(row.service_price_halalas / 100).toFixed(2)} {row.currency}</option>)}</select></label>}
        <label>{t("Communication", "التواصل")}<select value={communication} onChange={event => setCommunication(event.target.value as typeof communication)}><option value="video">{t("Video", "مرئي")}</option><option value="audio">{t("Audio", "صوتي")}</option><option value="chat">{t("Chat", "محادثة")}</option></select></label>
        {type === "public" && <>
          <fieldset className={`${s.preference} ${s.wide}`}><legend>{t("Preferred consultant gender", "جنس الاستشاري المفضل")}</legend><div className={s.segments}>{(["male", "female", "both"] as const).map(value => <label key={value} className={gender === value ? s.segmentSelected : undefined}><input type="radio" name="instant-gender" value={value} checked={gender === value} onChange={() => setGender(value)} /><span>{value === "male" ? t("Male", "ذكر") : value === "female" ? t("Female", "أنثى") : t("No preference", "لا تفضيل")}</span></label>)}</div></fieldset>
          <fieldset className={`${s.preference} ${s.wide}`}><legend>{t("Category", "التخصص")}</legend><div className={s.segments}>{[{ id: "", title: t("Any specialty", "جميع التخصصات") }, ...categories.map(row => ({ id: String(row.id), title: ar ? row.titleAr ?? row.title : row.title }))].map(row => <label key={row.id} className={category === row.id ? s.segmentSelected : ""}><input type="radio" name="instant-category" value={row.id} checked={category === row.id} onChange={() => changeCategory(row.id)} /><span>{row.title}</span></label>)}</div></fieldset>
          <fieldset className={`${s.preference} ${s.wide}`}><legend>{t("Consultation duration", "مدة الاستشارة")}</legend><div className={`${s.segments} ${s.durationOptions}`}>{settings.durations.map(row => <label key={row.id} className={duration === String(row.id) ? s.segmentSelected : undefined}><input type="radio" name="instant-duration" value={row.id} checked={duration === String(row.id)} onChange={() => setDuration(String(row.id))} /><span>{row.minutes} {t("minutes", "دقيقة")}<small>{(row.service_price_halalas / 100).toFixed(2)} {row.currency}</small></span></label>)}</div><p className={s.preferenceHint}>{t("Service prices are shown above. Review the final price, including any applicable tax, before paying.", "الأسعار أعلاه للخدمة. راجع السعر النهائي شاملاً أي ضرائب مطبقة قبل الدفع.")}</p></fieldset>
          <PaymentSelect method={method} change={setMethod} ar={ar} cardEnabled={cardEnabled} walletBalance={walletBalance} disabled={busy || Boolean(pending)} />
        </>}
        <label className={s.wide}>{t("What can we help you with?", "كيف يمكننا مساعدتك؟")}<textarea required rows={4} maxLength={555} placeholder={t("Briefly describe your symptoms or what you’d like to discuss…", "صف باختصار أعراضك أو ما تود مناقشته…")} value={problem} onChange={event => setProblem(event.target.value)} /><span className={s.fieldHint}><span>{t("Shared with your consultant to help prepare for your visit.", "تُشارك مع استشاريك للتحضير للاستشارة.")}</span><span dir="ltr">{problem.length}/555</span></span></label>
        {type === "public" && <fieldset className={`${s.preference} ${s.wide}`} aria-busy={interestCatalog.loading}><legend>{t("Choose what interests you most (optional)", "اختر ما يهمك أكثر (اختياري)")}</legend>
          {interestCatalog.loading ? <p className={s.preferenceHint} role="status">{t("Loading interests for this category…", "جارٍ تحميل اهتمامات هذا التخصص…")}</p> : interestCatalog.data === null ? <div><p className={s.preferenceHint}>{t("Interest options are currently unavailable. You can continue without selecting any.", "خيارات الاهتمامات غير متاحة حالياً. يمكنك المتابعة دون اختيارها.")}</p><button type="button" className={s.interestRetry} onClick={() => changeCategory(category)}>{t("Retry loading interests", "إعادة تحميل الاهتمامات")}</button></div> : !interestOptions.length ? <p className={s.preferenceHint}>{t("No interests are listed for this category yet. You can continue without selecting any.", "لا توجد اهتمامات لهذا التخصص حالياً. يمكنك المتابعة دون اختيارها.")}</p> : <details className={s.interestPicker}><summary><span className={s.interestIcon}><ListFilter size={19} aria-hidden="true" /></span><span className={s.interestTitle}>{interests.length ? t(`${interests.length} interests selected`, `تم اختيار ${interests.length} من الاهتمامات`) : t("Select your interests", "اختر اهتماماتك")}</span><span className={s.interestCount} aria-hidden="true">{interests.length}/20</span><ChevronDown size={17} className={s.interestChevron} aria-hidden="true" /></summary>
            <div className={s.interestTools}><div className={s.interestSearch}><Search size={16} aria-hidden="true" /><input type="search" aria-label={t("Search interests", "البحث في الاهتمامات")} placeholder={t("Search interests…", "ابحث عن الاهتمامات…")} value={interestSearch} onChange={event => setInterestSearch(event.target.value)} /></div><button type="button" onClick={() => setInterests([])} disabled={!interests.length}>{t("Clear selection", "مسح الاختيار")}</button></div>
            <div className={s.interestOptions}>{interestMatches.map(row => <label key={row.id}><input type="checkbox" checked={interests.includes(row.id)} disabled={interests.length >= 20 && !interests.includes(row.id)} onChange={event => setInterests(current => event.target.checked ? [...current, row.id] : current.filter(id => id !== row.id))} /><span>{ar ? row.title_ar ?? row.title : row.title}</span></label>)}</div>
            {!interestMatches.length && <p className={s.preferenceHint}>{t("No matching interests found.", "لا توجد اهتمامات مطابقة.")}</p>}<p className={s.preferenceHint}>{t("Choose up to 20 interests. Your choices help match you with a consultant.", "اختر حتى 20 اهتماماً للمساعدة في العثور على استشاري مناسب.")}</p>
          </details>}
        </fieldset>}
        <div className={`${s.formFooter} ${s.wide}`}><span><ShieldCheck size={17} />{t("Your information stays private and secure.", "معلوماتك خاصة وآمنة.")}</span><div className={s.actions}><button type="submit" disabled={!duration}>{busy ? t("Please wait…", "يرجى الانتظار…") : t("Review price", "مراجعة السعر")}<ArrowUpRight size={17} /></button></div></div>
      </fieldset>
    </form>{quote?.fingerprint === fingerprint && <><Price pricing={quote.pricing} ar={ar} /><p>{type === "private" ? t("Estimate only. No charge until the consultant accepts and you choose to pay.", "سعر تقديري. لا يتم الدفع إلا بعد موافقة الاستشاري واختيارك الدفع.") : t("Payment is collected before matching with available consultants.", "يتم تحصيل الدفع قبل البحث عن استشاري متاح.")}</p><div className={s.actions}><button disabled={busy || Boolean(pending) || !problem.trim()} onClick={() => run(() => command("create"))}>{type === "private" ? t("Send private request", "إرسال طلب خاص") : t("Pay and request a consultant", "الدفع وطلب استشاري")}{type === "public" && <strong>{quote.pricing.payable_amount} {quote.pricing.currency}</strong>}</button></div></>}
    </section>}
    {request && terminal.has(request.request_status) && <div className={s.actions}><button disabled={busy || Boolean(pending)} onClick={() => run(async () => { const active = await statusAction(); if (!active.ok) { fail(active); return; } if (active.value.data && !terminal.has(active.value.data.request_status)) { apply(active.value); return; } apply({ ...active.value, data: null }); setQuote(null); setSessionId(null); window.history.replaceState(null, "", window.location.pathname); })}>{t("Back to new request", "العودة إلى طلب جديد")}</button></div>}
    <section className={s.card}><div className={s.sectionHead}><span className={s.sectionIcon}><History size={22} /></span><div><h2>{t("Request history", "سجل الطلبات")}</h2><p>{t("Your recent requests, all in one place.", "طلباتك الأخيرة، في مكان واحد.")}</p></div></div>{history.data.length === 0 && <div className={s.empty}><History size={28} /><div><strong>{t("Your care journey starts here", "رحلتك نحو الرعاية تبدأ هنا")}</strong><p>{t("Once you send a request, you can track it here.", "بعد إرسال طلبك، يمكنك متابعته هنا.")}</p></div></div>}<div className={s.history}>{history.data.map(row => <button key={row.request_uuid} disabled={busy} onClick={() => run(async () => { const result = await statusAction(row.request_uuid); if (result.ok) { apply(result.value); setSessionId(null); window.history.replaceState(null, "", "?request=" + row.request_uuid); } else fail(result); })}><span className={s.sectionIcon}>{row.type === "private" ? <UserRound size={20} /> : <Users size={20} />}</span><span className={s.historyText}><strong>{row.type === "private" ? t("Private consultation", "استشارة خاصة") : t("Public consultation", "استشارة عامة")}</strong><small>{row.duration_minutes} {t("minutes", "دقيقة")} · {new Intl.DateTimeFormat(ar ? "ar-SA" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Riyadh" }).format(new Date(row.created_at))}</small></span><span className={s.statusBadge} data-status={row.request_status}>{states[row.request_status]}</span><ArrowUpRight size={17} /></button>)}</div><div className={s.actions}>{[-1, 1].map(step => {
      const page = history.meta?.pagination?.current_page ?? 1;
      return (step < 0 ? page > 1 : history.meta?.pagination?.has_more) && <button key={step} disabled={busy} onClick={() => run(async () => { const result = await historyAction(page + step); if (result.ok) setHistory(result.value); else fail(result); })}>{step < 0 ? t("Previous", "السابق") : t("Next", "التالي")}</button>;
    })}</div></section>
  </div>;
}
function PaymentSelect({ method, change, ar, cardEnabled, walletBalance, disabled }: { method: PaymentMethod; change: (value: PaymentMethod) => void; ar: boolean; cardEnabled: boolean; walletBalance: { balanceHalalas: number; currency: string } | null; disabled: boolean }) {
  const methods: PaymentMethod[] = cardEnabled ? ["wallet", "myfatoorah", "tamara"] : ["wallet", "tamara"];
  return <fieldset disabled={disabled} className={`${paymentStyles.choiceGroup} ${s.paymentGroup} ${s.wide}`}><legend>{ar ? "طريقة الدفع" : "Payment method"}</legend><div className={`${paymentStyles.payments} ${s.paymentOptions}`}>{methods.map(value => <label key={value} className={paymentStyles.choice}><input type="radio" name="instant-payment-method" value={value} checked={method === value} onChange={() => change(value)} />{value === "wallet" ? <Wallet size={19} /> : <CreditCard size={19} />}<span className={value === "wallet" ? paymentStyles.walletLabel : undefined}>{value === "wallet" ? (ar ? "المحفظة" : "Wallet") : value === "myfatoorah" ? (ar ? "بطاقة / دفع إلكتروني" : "Card / digital payment") : (ar ? "الدفع بالتقسيط" : "Pay in instalments")}{value === "wallet" && <small className={paymentStyles.walletBalance}>{walletBalance ? <>{ar ? "الرصيد" : "Balance"}: <bdi>{new Intl.NumberFormat(ar ? "ar-SA" : "en-SA", { style: "currency", currency: walletBalance.currency }).format(walletBalance.balanceHalalas / 100)}</bdi></> : (ar ? "الرصيد غير متاح" : "Balance unavailable")}</small>}</span><span className={paymentStyles.radioMark} aria-hidden="true" /></label>)}</div></fieldset>;
}
function Price({ pricing, ar }: { pricing: Pricing; ar: boolean }) {
  return <dl className={s.price}>{([[ar ? "الخدمة" : "Service", pricing.service_amount], [ar ? "الخصم" : "Discount", pricing.discount_amount], [ar ? "المجموع الفرعي" : "Subtotal", pricing.subtotal], [ar ? "الضريبة" : "Tax", pricing.total_tax_amount], [ar ? "الإجمالي" : "Total", pricing.payable_amount]]).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value} {pricing.currency}</dd></div>)}</dl>;
}

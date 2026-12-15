"use client";
import { useUiText } from "@/i18n/use-ui-text";

import { useEffect, useRef, useState } from "react";
import { myFatoorahPaymentId, checkoutCanPay, type MyFatoorahResult } from "@/lib/payments/myfatoorah";
import Script from "next/script";
import { useLocale } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import type { Checkout } from "@/lib/api/zuwara/checkouts";
import { paymentSessionAction, verifyPaymentAction, paymentStatusAction } from "./actions";
import { ArrowRight, CheckCircle2, CreditCard, LoaderCircle, LockKeyhole, ShieldCheck } from "lucide-react";
import Link from "next/link";
import s from "./checkout.module.css";
declare global { interface Window { myfatoorah?: { init: (config: { sessionId: string; containerId: string; shouldHandlePaymentUrl: boolean; callback: (response: MyFatoorahResult) => void }) => void } } }
export default function Payment({ initial, scriptUrl, hostedUrl }: { initial: Checkout; scriptUrl: string; hostedUrl: string | null }) {
  const uiText = useUiText();
  const ar = useLocale() === "ar", router = useRouter();
  const [checkout, setCheckout] = useState(initial), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [recovered, setRecovered] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null), [sdkReady, setSdkReady] = useState(false);
  const paymentId = useRef<string | undefined>(undefined), initialized = useRef<string | null>(null);
  async function verify(reference?: string) {
    if (reference) {
      paymentId.current = reference;
      try { sessionStorage.setItem("zuwara-payment:" + initial.checkout_id, reference); } catch { /* Verification can continue without storage. */ }
    }
    setBusy(true); setError("");
    try {
      const result = await verifyPaymentAction(initial.checkout_id, paymentId.current);
      if (!result.ok) throw new Error(); setCheckout(result.checkout);
      if (result.checkout.paid) {
        try { sessionStorage.removeItem("zuwara-payment:" + initial.checkout_id); } catch { /* No payment mutation occurs in browser storage. */ }
      }
      if (!result.checkout.paid) setError(ar ? "لم يتم تأكيد الدفع بعد. لا تبدأ دفعة جديدة." : "Payment is not confirmed yet. Do not start another payment.");
      router.refresh();
    } catch { setError(ar ? "تعذر التحقق. تحقق من الحالة أو تواصل مع الدعم قبل الدفع مجدداً." : "Verification is unavailable. Check this payment's status or contact support before paying again."); }
    finally { setBusy(false); }
  }
  function initialize(id: string) {
    if (!window.myfatoorah || initialized.current === id) return;
    initialized.current = id;
    window.myfatoorah.init({ sessionId: id, containerId: "zuwara-payment", shouldHandlePaymentUrl: true,
      callback: response => {
        const reference = myFatoorahPaymentId(response, id, initial.checkout_id);
        if (reference) void verify(reference);
        else setError(ar ? "اكتملت الخطوة لدى بوابة الدفع. تحقق من حالة الدفع." : "The gateway step completed. Check the payment status.");
      } });
  }
  async function begin() {
    setBusy(true); setError("");
    try { const result = await paymentSessionAction(initial.checkout_id); if (!result.ok) throw new Error(); setSessionId(result.session.sessionId);
      if (sdkReady) initialize(result.session.sessionId);
    } catch { setError(ar ? "تعذر بدء جلسة الدفع. أعد محاولة الجلسة نفسها." : "Unable to start the payment session. Retry this same checkout."); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("zuwara-payment:" + initial.checkout_id);
      if (saved && /^[A-Za-z0-9_-]{1,200}$/.test(saved)) { paymentId.current = saved; Promise.resolve().then(() => setRecovered(true)); }
    } catch { /* Recovery remains available through backend status/support. */ }
  }, [initial.checkout_id]);
  const review = checkout.status === "review_required";
  const canPay = checkoutCanPay(checkout);
  async function checkStatus() {
    if (paymentId.current || hostedUrl) { await verify(); return; }
    setBusy(true); setError("");
    try { setCheckout(await paymentStatusAction(initial.checkout_id)); }
    catch { setError(ar ? "تعذر تحميل الحالة. حاول لاحقاً أو تواصل مع الدعم." : "Unable to check payment status. Try later or contact support."); }
    finally { setBusy(false); }
  }
  const t = (en: string, arabic: string) => ar ? arabic : en;
  const amount = new Intl.NumberFormat(ar ? "ar-SA" : "en-GB", { style: "currency", currency: checkout.currency }).format(Number(checkout.amount));
  return <section className={s.card} dir={ar ? "rtl" : "ltr"} aria-labelledby="secure-checkout-title">
    <header className={s.header}><span className={s.icon}>{checkout.paid ? <CheckCircle2 size={28}/> : <LockKeyhole size={26}/>}</span><h1 id="secure-checkout-title">{checkout.paid ? t("Payment confirmed", "تم تأكيد الدفع") : t("Secure checkout", "الدفع الآمن")}</h1><p>{checkout.paid ? t("Your payment has been verified. You can view your appointment below.", "تم التحقق من الدفع. يمكنك عرض موعدك أدناه.") : t("Complete your payment securely to continue your appointment.", "أكمل الدفع بأمان للمتابعة في حجز موعدك.")}</p></header>
    <div className={s.total}><span>{checkout.paid ? t("Amount paid", "المبلغ المدفوع") : t("Total to pay", "الإجمالي المستحق")}</span><strong><bdi>{amount}</bdi></strong></div>
    {checkout.paid ? <Link className={s.primary} href={(ar ? "/ar" : "") + "/dashboard/appointments/" + checkout.appointment_id}>{t("View appointment", "عرض الموعد")}<ArrowRight size={18}/></Link> : <>
      {review ? <p className={s.notice} role="alert">{t("Your payment needs review. Please contact support before paying again.", "عملية الدفع تحتاج إلى مراجعة. يرجى التواصل مع الدعم قبل الدفع مجدداً.")}</p> : !canPay ? <p className={s.notice} role="status">{t("This checkout is not accepting payments. Check its status below or contact support.", "عملية الدفع هذه لا تقبل دفعات جديدة. تحقق من حالتها أدناه أو تواصل مع الدعم.")}</p> : hostedUrl ? <a data-action="pay" className={s.primary} href={hostedUrl}>{t("Pay securely", "الدفع بأمان")}<ArrowRight size={18}/></a> : !sessionId ? <button type="button" data-action="pay" className={s.primary} disabled={busy} onClick={begin}>{busy ? <LoaderCircle size={18} className={s.spinner}/> : <CreditCard size={20}/>}<span>{busy ? t("Preparing secure payment...", "جارٍ تجهيز الدفع الآمن...") : t("Pay securely", "الدفع بأمان")}</span><ArrowRight size={18}/></button> : null}
      {canPay && sessionId && !hostedUrl && <><div className={s.formHeading}><CreditCard size={18}/><span>{t("Enter your payment details", "أدخل بيانات الدفع")}</span></div>{!sdkReady && <p className={s.loading} role="status"><LoaderCircle size={17} className={s.spinner}/>{t("Loading secure payment form...", "جارٍ تحميل نموذج الدفع الآمن...")}</p>}<Script src={scriptUrl} strategy="afterInteractive" onReady={()=>{setSdkReady(true);initialize(sessionId);}} onError={()=>setError(ar ? "تعذر تحميل نموذج الدفع. حدّث الصفحة لإعادة المحاولة بنفس العملية." : "The payment form could not load. Reload this page to retry the same checkout.")} /></>}
      <div className={s.paymentForm} id="zuwara-payment" hidden={!canPay || !sessionId || Boolean(hostedUrl)}/>
      {error && <p className={s.error} role="alert">{uiText(error)}</p>}
      <details className={s.recovery} open={Boolean(error) || !canPay || recovered || undefined}><summary>{t("Already paid or need help?", "هل دفعت بالفعل أو تحتاج إلى مساعدة؟")}</summary><div><p>{t("Check this payment before trying again. Do not make another payment if money has already been deducted.", "تحقق من هذه العملية قبل إعادة المحاولة. لا تدفع مرة أخرى إذا تم خصم المبلغ بالفعل.")}</p><button type="button" data-action="check-status" className={s.secondary} disabled={busy} onClick={()=>void checkStatus()}>{busy ? t("Checking...", "جارٍ التحقق...") : t("Check payment status", "التحقق من حالة الدفع")}</button></div></details>
    </>}
    <footer className={s.security}><ShieldCheck size={17}/><span>{t("Your payment details are handled securely. Payment confirmation is verified by our server.", "تتم معالجة بيانات الدفع بأمان والتحقق من تأكيد الدفع عبر خادمنا.")}</span></footer>
  </section>;
}

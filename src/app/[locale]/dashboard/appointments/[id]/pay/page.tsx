import { redirect, unstable_rethrow } from "next/navigation";
import { getLocale } from "next-intl/server";
import { continueAppointmentPayment, readPaymentOptions, type PaymentOptions } from "@/lib/api/zuwara/checkouts";
import { loadAppointment, isTherapyAppointment } from "@/lib/api/zuwara/appointments";
import { ZuwaraV2Error } from "@/lib/api/zuwara/v2";
import { requireSession } from "@/lib/auth/session";
import Link from "next/link";
import { CreditCard, Wallet, ShieldCheck, ArrowLeft } from "lucide-react";
import PaymentSubmit from "./PaymentSubmit";
import s from "./payment.module.css";
const errors: Record<string, [string, string]> = {
  INSUFFICIENT_WALLET_BALANCE: ["Insufficient wallet balance. Recharge your wallet, then retry this appointment.", "رصيد المحفظة غير كافٍ. اشحن المحفظة ثم أعد دفع هذا الموعد."],
  EXISTING_GATEWAY_PAYMENT: ["A checkout or invoice already exists. Verify that payment before paying again.", "توجد عملية دفع أو فاتورة سابقة. تحقق من حالتها قبل الدفع مرة أخرى."],
  PAYMENT_WINDOW_CLOSED: ["This payment window has expired. Check your appointment details.", "انتهت مهلة الدفع. تحقق من تفاصيل الموعد."],
  PAYMENT_REVIEW_REQUIRED: ["Payment needs review. Check its status or contact support before paying again.", "يلزم مراجعة الدفع. تحقق من الحالة أو تواصل مع الدعم قبل الدفع مرة أخرى."],
  PAYMENT_METHOD_CHANGE_UNAVAILABLE: ["This payment cannot change method right now. Check the existing payment below.", "لا يمكن تغيير طريقة الدفع حالياً. تحقق من عملية الدفع الحالية أدناه."],
  PAYMENT_BUSY: ["Payment is being processed. Check the appointment before retrying.", "تتم معالجة الدفع. تحقق من الموعد قبل إعادة المحاولة."],
};
async function continuePayment(form: FormData) {
  "use server";
  await requireSession();
  const id = String(form.get("appointment") ?? ""), method = String(form.get("method") ?? ""), locale = await getLocale();
  const prefix = locale === "ar" ? "/ar" : "";
  let destination: string;
  try {
    const result = await continueAppointmentPayment(id, method);
    destination = result.checkoutId ? prefix + "/dashboard/checkouts/" + result.checkoutId : prefix + "/dashboard/appointments/" + id;
  } catch (error) {
    if (!(error instanceof ZuwaraV2Error)) throw error;
    destination = prefix + "/dashboard/appointments/" + id + "/pay?error=" + (errors[error.code] ? error.code : "PAYMENT_REVIEW_REQUIRED") + (["wallet", "myfatoorah", "tamara"].includes(method) ? "&method=" + method : "");
  }
  redirect(destination);
}
export default async function PayAppointment({ params, searchParams }: { params: Promise<{ id: string; locale: string }>; searchParams: Promise<{ method?: string; error?: string; change?: string }> }) {
  await requireSession();
  const { id, locale } = await params, query = await searchParams, ar = locale === "ar";
  const appointment = await loadAppointment(id);
  const prefix = ar ? "/ar" : "";
  if (appointment.status.code !== 7) redirect(prefix + "/dashboard/appointments/" + id);
  let recovery: PaymentOptions | null = null;
  try { recovery = await readPaymentOptions(id); } catch (error) { unstable_rethrow(error); }
  const message = query.error && !(query.error === "EXISTING_GATEWAY_PAYMENT" && recovery?.can_switch_method) ? errors[query.error] : undefined;
  const labels: Record<string, string> = { wallet: ar ? "المحفظة" : "Wallet", myfatoorah: ar ? "بطاقة / دفع إلكتروني" : "Card / digital payment", tamara: ar ? "الدفع بالتقسيط" : "Pay in instalments" };
  const methods = isTherapyAppointment(appointment) ? ["myfatoorah", "tamara"] : ["wallet", "myfatoorah", "tamara"];
  const selected = query.change !== "1" && query.method && methods.includes(query.method) ? query.method : null;
  const amount = new Intl.NumberFormat(ar ? "ar-SA" : "en-GB", { style: "currency", currency: "SAR" }).format(appointment.amount.payable_halalas / 100);
  return <section className={s.page} dir={ar ? "rtl" : "ltr"}>
    <Link className={s.back} href={prefix + "/dashboard/appointments/" + id}><ArrowLeft size={16}/>{ar ? "العودة إلى الموعد" : "Back to appointment"}</Link>
    <div className={s.card}>
      <header className={s.header}><span className={s.icon}><ShieldCheck size={25}/></span><div><h1>{ar ? "إتمام الدفع" : "Complete your payment"}</h1><p>{selected ? (ar ? "تم حفظ موعدك. تابع بطريقة الدفع التي اخترتها." : "Your appointment is saved. Continue with your selected payment method.") : (ar ? "اختر طريقة الدفع لإكمال موعدك المحفوظ." : "Choose how to pay for your saved appointment.")}</p></div></header>
      <div className={s.summary}><div><span>{ar ? "رقم الموعد" : "Appointment"}</span><strong>{appointment.appointment_number}</strong></div><div><span>{ar ? "الإجمالي المستحق" : "Total to pay"}</span><strong className={s.amount}><bdi>{amount}</bdi></strong></div></div>
      {message && <p className={s.error} role="alert">{message[ar ? 1 : 0]}</p>}
      {recovery?.checkout && <div className={s.recovery}>
        <h2>{ar ? "عملية الدفع الحالية" : "Existing payment"}</h2>
        <p>{recovery.checkout.can_resume ? (ar ? "يمكنك إكمال عملية الدفع الحالية أو اختيار طريقة أخرى قبل الدفع." : "Resume this unpaid checkout, or choose another method before paying.") : (ar ? "تحقق من حالة هذه العملية قبل أي دفعة جديدة." : "Check this payment before making another payment.")}</p>
        {recovery.checkout.expires_at && <p>{ar ? "انتهاء صلاحية الدفع:" : "Checkout expires:"} <bdi>{new Intl.DateTimeFormat(ar ? "ar-SA-u-ca-gregory" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Riyadh" }).format(new Date(recovery.checkout.expires_at))}</bdi> {ar ? "بتوقيت السعودية" : "Saudi time"}</p>}
        <Link className={s.secondary} href={prefix + "/dashboard/checkouts/" + recovery.checkout.checkout_id}>{recovery.checkout.can_resume ? (ar ? "إكمال الدفع الحالي" : "Resume existing payment") : (ar ? "عرض حالة الدفع" : "View payment status")}</Link>
        {recovery.can_switch_method && selected && <Link className={s.secondary} href={prefix + "/dashboard/appointments/" + id + "/pay?change=1"}>{ar ? "تغيير طريقة الدفع" : "Change payment method"}</Link>}
      </div>}
      {recovery?.has_invoice && <div className={s.recovery}><p>{ar ? "توجد فاتورة مرتبطة بهذا الموعد. أكملها أو تحقق من حالتها قبل الدفع بطريقة أخرى." : "An invoice is linked to this booking. Resume it or have its payment checked before using another method."}</p>{recovery.invoice_url && <a className={s.secondary} href={recovery.invoice_url}>{ar ? "فتح فاتورة الدفع الحالية" : "Open existing payment invoice"}</a>}</div>}
      {!recovery && <p className={s.error} role="alert">{ar ? "تعذر تحميل حالة الدفع. حدّث الصفحة أو تواصل مع الدعم قبل الدفع." : "Payment status could not be loaded. Refresh this page or contact support before paying."}</p>}
      {recovery && !recovery.has_invoice && (!recovery.checkout || recovery.can_switch_method) && <form action={continuePayment}><input type="hidden" name="appointment" value={id}/>
        {selected ? <><input type="hidden" name="method" value={selected}/><div className={s.selected}><CreditCard size={22}/><div><span>{ar ? "طريقة الدفع المحددة" : "Selected payment method"}</span><strong>{labels[selected]}</strong></div></div></> : <fieldset className={s.methods}><legend>{ar ? "طريقة الدفع" : "Payment method"}</legend>{methods.map(method => <label className={s.method} key={method}><input type="radio" name="method" value={method} defaultChecked={method === "myfatoorah"}/>{method === "wallet" ? <Wallet size={21}/> : <CreditCard size={21}/>}<span>{labels[method]}</span></label>)}</fieldset>}
        <PaymentSubmit ar={ar}/>
      </form>}
      <p className={s.note}><ShieldCheck size={16}/>{ar ? "يتم تأكيد الدفع بأمان قبل إرسال الموعد إلى الاستشاري." : "Payment is securely verified before your appointment is sent to the consultant."}</p>
    </div>
  </section>;
}

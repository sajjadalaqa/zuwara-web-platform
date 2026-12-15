import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { startCheckout, payAppointmentWallet } from "@/lib/api/zuwara/checkouts";
import { loadAppointment, isTherapyAppointment } from "@/lib/api/zuwara/appointments";
import { ZuwaraV2Error } from "@/lib/api/zuwara/v2";
import { requireSession } from "@/lib/auth/session";
import s from "@/app/[locale]/dashboard/wallet/wallet.module.css";
const errors: Record<string, [string, string]> = {
  INSUFFICIENT_WALLET_BALANCE: ["Insufficient wallet balance. Recharge your wallet, then retry this appointment.", "رصيد المحفظة غير كافٍ. اشحن المحفظة ثم أعد دفع هذا الموعد."],
  EXISTING_GATEWAY_PAYMENT: ["A checkout or invoice already exists. Verify that payment before paying again.", "توجد عملية دفع أو فاتورة سابقة. تحقق من حالتها قبل الدفع مرة أخرى."],
  PAYMENT_WINDOW_CLOSED: ["This payment window has expired. Check your appointment details.", "انتهت مهلة الدفع. تحقق من تفاصيل الموعد."],
  PAYMENT_REVIEW_REQUIRED: ["Payment needs review. Check its status or contact support before paying again.", "يلزم مراجعة الدفع. تحقق من الحالة أو تواصل مع الدعم قبل الدفع مرة أخرى."],
  PAYMENT_BUSY: ["Payment is being processed. Check the appointment before retrying.", "تتم معالجة الدفع. تحقق من الموعد قبل إعادة المحاولة."],
};
async function continuePayment(form: FormData) {
  "use server";
  await requireSession();
  const id = String(form.get("appointment") ?? ""), method = String(form.get("method") ?? ""), locale = await getLocale();
  const prefix = locale === "ar" ? "/ar" : "";
  let destination: string;
  try {
    if (method === "wallet") {
      const appointment = await loadAppointment(id);
      if (isTherapyAppointment(appointment)) throw new Error("Use therapy checkout.");
      await payAppointmentWallet(id);
      destination = prefix + "/dashboard/appointments/" + id;
    } else {
      const checkout = await startCheckout(id, method);
      destination = prefix + "/dashboard/checkouts/" + checkout.checkout_id;
    }
  } catch (error) {
    if (!(error instanceof ZuwaraV2Error)) throw error;
    destination = prefix + "/dashboard/appointments/" + id + "/pay?error=" + (errors[error.code] ? error.code : "PAYMENT_REVIEW_REQUIRED");
  }
  redirect(destination);
}
export default async function PayAppointment({ params, searchParams }: { params: Promise<{ id: string; locale: string }>; searchParams: Promise<{ method?: string; error?: string }> }) {
  await requireSession();
  const { id, locale } = await params, query = await searchParams, ar = locale === "ar";
  const appointment = await loadAppointment(id);
  const prefix = ar ? "/ar" : "";
  if (appointment.status.code !== 7) redirect(prefix + "/dashboard/appointments/" + id);
  const message = query.error ? errors[query.error] : undefined;
  return <section className={s.card}><h1>{ar ? "متابعة دفع الموعد" : "Continue appointment payment"}</h1>
    {message && <p role="alert">{message[ar ? 1 : 0]}</p>}
    <form action={continuePayment}><input type="hidden" name="appointment" value={id} />
      <select name="method" defaultValue={query.method === "tamara" ? "tamara" : "myfatoorah"}>
        {!isTherapyAppointment(appointment) && <option value="wallet">{ar ? "المحفظة" : "Wallet"}</option>}
        <option value="myfatoorah">{ar ? "بطاقة / دفع إلكتروني" : "Card / digital payment"}</option><option value="tamara">{ar ? "الدفع بالتقسيط" : "Pay in instalments"}</option>
      </select>
      <button className={s.addBtn}>{ar ? "متابعة" : "Continue"}</button>
    </form></section>;
}

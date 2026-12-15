"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { CalendarDays, CreditCard, Clock3 } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { prepareCareAction, submitCareAction, type CareQuote } from "../../../_care/commands";
import s from "../detail.module.css";

type Review = { planId: string; title: string; quote: CareQuote; method: string };
let draft: Review | null = null;

export function stageTherapyReview(value: Review) {
  draft = value;
}

const subscribe = () => () => {};
const snapshot = () => draft;
const serverSnapshot = () => null;

export default function TherapyReview({ id, ar }: { id: string; ar: boolean }) {
  const review = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const copy = (en: string, arabic: string) => ar ? arabic : en;
  const plan = (ar ? "/ar" : "") + "/dashboard/therapy/" + id;
  if (!review || review.planId !== id) return (
    <section className={s.panel}>
      <h1>{copy("Review package price", "مراجعة سعر الباقة")}</h1>
      <p>{copy("Open the therapy plan to generate a new price preview or resume a pending booking.", "افتح الخطة العلاجية لإنشاء معاينة جديدة أو متابعة حجز معلّق.")}</p>
      <Link className={s.primary} href={plan + "#therapy-booking"}>{copy("Back to therapy booking", "العودة إلى حجز العلاج")}</Link>
    </section>
  );
  const { quote, method } = review;
  const money = (value: number) => new Intl.NumberFormat(ar ? "ar-SA" : "en-SA", { style: "currency", currency: quote.currency }).format(value / 100);

  const scheduleDate = new Intl.DateTimeFormat(ar ? "ar-SA-u-ca-gregory" : "en-GB", { dateStyle: "medium", timeZone: "UTC" });
  const number = new Intl.NumberFormat(ar ? "ar-SA" : "en");

  async function confirm() {
    setBusy(true);
    setError("");
    try {
      const prepared = await prepareCareAction("therapy", quote.token);
      if (!prepared.ok) { setError(prepared.error); return; }
      const result = await submitCareAction("therapy", quote.token);
      if (!result.ok) { setError(result.error); return; }
      if ("group" in result && result.group) {
        draft = null;
        router.replace("/dashboard/therapy/groups/" + result.group + (result.requiresPayment ? "" : "?booked=1"));
        return;
      }
    } catch {
      setError(copy("Check your therapy appointments or retry this same booking.", "تحقق من مواعيد العلاج أو أعد محاولة الحجز نفسه."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={s.page} dir={ar ? "rtl" : "ltr"}>
      <Link className={s.back} href={plan + "#therapy-booking"}>{copy("Back to therapy booking", "العودة إلى حجز العلاج")}</Link>
      <section className={s.quoteCard} aria-labelledby="therapy-price">
        <header className={s.quoteHeader}><CreditCard size={24} aria-hidden="true" /><div><h1 id="therapy-price">{copy("Review package price", "مراجعة سعر الباقة")}</h1><span>{review.title}</span></div></header>
        <div className={s.quoteBody}>
          <div className={s.quoteReceipt}>
            <div className={s.quoteTotal}><span>{copy("Total to pay", "المبلغ الإجمالي")}</span><bdi>{money(quote.payable)}</bdi></div>
            <dl className={s.quoteBreakdown}>
              <div><dt>{copy("Session charges", "سعر الجلسات")}</dt><dd><bdi>{money(quote.service)}</bdi></dd></div>
              <div><dt>{copy("Tax", "الضريبة")}</dt><dd><bdi>{money(quote.tax)}</bdi></dd></div>
              <div><dt>{copy("Payment", "الدفع")}</dt><dd>{method === "wallet" ? copy("Wallet", "المحفظة") : method === "myfatoorah" ? copy("Card / digital payment", "بطاقة / دفع إلكتروني") : copy("Pay in instalments", "الدفع بالتقسيط")}</dd></div>
            </dl>
          </div>
          {!!quote.sessions?.length && <div className={s.quoteSchedule}>
            <h2><CalendarDays size={17} aria-hidden="true" />{copy("Package schedule", "مواعيد الباقة")}<span className={s.scheduleZone}>{copy("Riyadh time", "توقيت الرياض")}</span></h2>
            <ol>{quote.sessions.map((item) => (
              <li key={item.session_number}>
                <strong>{copy("Session", "الجلسة")} {number.format(item.session_number)}</strong>
                <time dateTime={item.date}>{scheduleDate.format(new Date(item.date + "T12:00:00Z"))}</time>
                <bdi>{item.time.replace(/^(\d{2})(\d{2})$/, "$1:$2")} – {item.end_time.replace(/^(\d{2})(\d{2})$/, "$1:$2")}</bdi>
              </li>
            ))}</ol>
          </div>}
        </div>
        <footer className={s.quoteFooter}><p><Clock3 size={15} aria-hidden="true" />{copy("Slots are not reserved by this preview.", "لا يتم حجز المواعيد عند معاينة السعر.")}</p>
          <button type="button" className={s.button} disabled={busy} onClick={confirm}>{busy ? copy("Confirming…", "جارٍ التأكيد…") : copy("Confirm package booking and payment", "تأكيد حجز الباقة والدفع")}</button>
        </footer>
        {error && <p role="alert" className={s.error}>{error}</p>}
      </section>
    </main>
  );
}

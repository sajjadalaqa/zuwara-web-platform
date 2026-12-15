import { customerPaymentText } from "@/lib/payments/display";
import Link from "next/link";
import { getLocale } from "next-intl/server";
import { ArrowLeft, Building2, CalendarDays, Clock3, HousePlus, MapPin, ReceiptText, Wallet } from "lucide-react";
import { homeBooking } from "@/lib/api/d4h/history";
import { currency, stamp } from "../../_care/ui";
import PayVisit from "./PayVisit";
import s from "./visit-detail.module.css";

type Props = { params: Promise<{ id: string }> };

function scheduledStart(date: string, slot: string, start: string | null) {
  if (start && Number.isFinite(Date.parse(start))) return start;
  if (/^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{2}:\d{2}(:\d{2})?$/.test(slot)) {
    const fallback = date + "T" + slot + "Z";
    if (Number.isFinite(Date.parse(fallback))) return fallback;
  }
  return Number.isFinite(Date.parse(date)) && /T\d{2}:\d{2}/.test(date) ? date : null;
}

export default async function HomeVisitPage({ params }: Props) {
  const { id } = await params;
  const [locale, item] = await Promise.all([getLocale(), homeBooking(id)]);
  const ar = locale === "ar";
  const t = (en: string, arabic: string) => ar ? arabic : en;
  const status = item.status.toLowerCase();
  const statuses: Record<string, string> = {
    waiting: t("Awaiting confirmation", "بانتظار التأكيد"),
    pending: t("Pending", "قيد الانتظار"),
    accept: t("Confirmed", "مؤكدة"),
    accepted: t("Confirmed", "مؤكدة"),
    confirmed: t("Confirmed", "مؤكدة"),
    completed: t("Completed", "مكتملة"),
    cancelled: t("Cancelled", "ملغاة"),
    rejected: t("Declined", "مرفوضة"),
  };
  const paymentState = item.payment?.payment_state || item.payment?.status;
  const paid = [item.payment?.status, item.payment?.payment_state].includes("paid");
  const paymentLabel = paid ? t("Paid", "مدفوع") :
    paymentState && !["pending", "unpaid"].includes(paymentState)
      ? paymentState.replaceAll("_", " ")
      : t("Awaiting payment", "بانتظار الدفع");
  const rawMethod = item.payment?.payment_method || item.payment?.method;
  const method = rawMethod === "wallet" ? t("Wallet", "المحفظة") : customerPaymentText(rawMethod?.replaceAll("_", " "), ar ? "ar" : "en");
  const title = ar ? item.service.name_ar || item.service.name : item.service.name;
  const start = scheduledStart(item.scheduled.date, item.scheduled.booking_slot, item.scheduled.start_at);
  const amount = item.amount;
  const formatAmount = (value: string) => value.trim() && Number.isFinite(Number(value))
    ? currency(Math.round(Number(value) * 100), amount.currency, ar)
    : value ? value + " " + amount.currency : "—";
  const timeline = item.timeline ?? [];

  return (
    <div className={s.page} dir={ar ? "rtl" : "ltr"}>
      <Link href={(ar ? "/ar" : "") + "/dashboard/home-visits"} className={s.back}>
        <ArrowLeft size={17} aria-hidden="true" />{t("Back to home visits", "العودة إلى الزيارات المنزلية")}
      </Link>
      <header className={s.hero}>
        <div className={s.heroHead}>
          <span className={s.heroIcon}><HousePlus size={24} aria-hidden="true" /></span>
          <div className={s.heroRef}>{t("Home visit", "زيارة منزلية")} <bdi>#{item.id}</bdi></div>
          <span className={s.status} data-status={status}>{statuses[status] || status.replaceAll("_", " ")}</span>
        </div>
        <h1>{title}</h1>
        {item.provider.name && <p className={s.provider}><Building2 size={17} aria-hidden="true" />{item.provider.name}</p>}
      </header>

      <div className={s.layout}>
        <div className={s.stack}>
          <section className={s.card} aria-labelledby="visit-schedule">
            <h2 id="visit-schedule"><span className={s.icon}><CalendarDays size={20} aria-hidden="true" /></span>{t("Visit schedule", "موعد الزيارة")}</h2>
            <dl className={s.schedule}>
              <div><dt>{t("Starts", "البداية")}</dt><dd>{start ? <time dateTime={start}>{stamp(start, ar)}</time> : <bdi>{[item.scheduled.date, item.scheduled.booking_slot].filter(Boolean).join(" · ") || "—"}</bdi>}</dd></div>
              <div><dt>{t("Ends", "النهاية")}</dt><dd>{item.scheduled.end_at ? <time dateTime={item.scheduled.end_at}>{stamp(item.scheduled.end_at, ar)}</time> : "—"}</dd></div>
            </dl>
            {start && <p className={s.timezone}><Clock3 size={14} aria-hidden="true" />{t("Riyadh time", "بتوقيت الرياض")}</p>}
          </section>
          <section className={s.card} aria-labelledby="visit-location">
            <h2 id="visit-location"><span className={s.icon}><MapPin size={20} aria-hidden="true" /></span>{t("Visit address", "عنوان الزيارة")}</h2>
            <p className={s.address} dir="auto">{item.address || t("Address unavailable", "العنوان غير متاح")}</p>
            {item.description?.trim() && <div className={s.description}><h3>{t("Visit notes", "ملاحظات الزيارة")}</h3><p dir="auto">{item.description}</p></div>}
          </section>
          <section className={s.card} aria-labelledby="visit-timeline">
            <h2 id="visit-timeline"><span className={s.icon}><Clock3 size={20} aria-hidden="true" /></span>{t("Visit timeline", "سجل الزيارة")}</h2>
            {timeline.length ? <ol className={s.timeline}>
              {timeline.map(event => {
                const bookingCreated = /^patient created booking; awaiting verified wallet payment\.?$/i.test(event.message?.trim() ?? "");
                return <li key={event.id}>
                  <strong dir="auto">{bookingCreated
                    ? t("Visit booked. Awaiting payment.", "تم حجز الزيارة. بانتظار الدفع.")
                    : event.message || event.key}</strong>
                  <span>
                    {!bookingCreated && event.type && <bdi>{event.type.replaceAll("_", " ")}</bdi>}
                    <time dateTime={event.occurred_at}>{stamp(event.occurred_at, ar)}</time>
                  </span>
                </li>;
              })}
            </ol> : <p className={s.empty}>{t("No updates for this visit yet.", "لا توجد تحديثات لهذه الزيارة بعد.")}</p>}
          </section>
        </div>

        <div className={s.stack}>
          <section className={s.card} aria-labelledby="visit-payment">
            <h2 id="visit-payment"><span className={s.icon}><Wallet size={20} aria-hidden="true" /></span>{t("Payment", "الدفع")}</h2>
            <div className={s.total}>
              <div><span>{t("Visit total", "إجمالي الزيارة")}</span><strong>{currency(amount.total_halalas, amount.currency, ar)}</strong></div>
              <span className={s.status} data-status={paid ? "paid" : "awaiting-payment"}>{paymentLabel}</span>
            </div>
            <dl className={s.prices}>
              <div><dt>{t("Subtotal", "المجموع الفرعي")}</dt><dd>{formatAmount(amount.subtotal)}</dd></div>
              <div><dt>{t("Discount", "الخصم")}</dt><dd>{formatAmount(amount.discount)}</dd></div>
              <div><dt>{t("Tax", "الضريبة")}</dt><dd>{formatAmount(amount.tax)}</dd></div>
            </dl>
            {item.payment && <dl className={s.facts}>
              {method && <div><dt>{t("Method", "طريقة الدفع")}</dt><dd>{method}</dd></div>}
              {item.payment.id != null && <div><dt>{t("Payment reference", "مرجع الدفع")}</dt><dd><bdi>{item.payment.id}</bdi></dd></div>}
              {(item.payment.transaction_id || item.payment.reference) && <div><dt>{t("Transaction", "المعاملة")}</dt><dd><bdi>{item.payment.transaction_id || item.payment.reference}</bdi></dd></div>}
              {item.payment.paid_at && <div><dt>{t("Paid on", "تاريخ الدفع")}</dt><dd><time dateTime={item.payment.paid_at}>{stamp(item.payment.paid_at, ar)}</time></dd></div>}
              {item.payment.amount_halalas !== undefined && <div><dt>{t("Payment amount", "مبلغ الدفع")}</dt><dd>{currency(item.payment.amount_halalas, item.payment.currency || amount.currency, ar)}</dd></div>}
            </dl>}
            {item.booking_group_id && !paid && <PayVisit group={item.booking_group_id} reference={item.id} ar={ar} />}
          </section>
          <section className={s.card} aria-labelledby="visit-record">
            <h2 id="visit-record"><span className={s.icon}><ReceiptText size={20} aria-hidden="true" /></span>{t("Booking record", "بيانات الحجز")}</h2>
            <dl className={s.facts}>
              <div><dt>{t("Reference", "المرجع")}</dt><dd><bdi>{item.id}</bdi></dd></div>
              {item.booking_group_id && <div><dt>{t("Booking group", "مجموعة الحجز")}</dt><dd><bdi className={s.identifier}>{item.booking_group_id}</bdi></dd></div>}
              <div><dt>{t("Created", "تاريخ الإنشاء")}</dt><dd><time dateTime={item.created_at}>{stamp(item.created_at, ar)}</time></dd></div>
              <div><dt>{t("Last updated", "آخر تحديث")}</dt><dd><time dateTime={item.updated_at}>{stamp(item.updated_at, ar)}</time></dd></div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}

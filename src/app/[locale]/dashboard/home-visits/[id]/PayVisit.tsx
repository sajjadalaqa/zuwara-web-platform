"use client";

import { Check, Wallet } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { payHomeAction } from "@/app/[locale]/provider/[id]/book/booking-api";
import s from "./visit-detail.module.css";

export default function PayVisit({ group, reference, ar }: { group: string; reference: number; ar: boolean }) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");
  const [paid, setPaid] = useState(false);
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const paymentStarted = useRef(false);
  const retryMessage = ar
    ? "تعذر تأكيد الدفع. تحقق من رصيد المحفظة قبل إعادة المحاولة لهذا الحجز."
    : "Payment is still unconfirmed. Check your wallet before retrying this booking.";

  return (
    <div className={s.paymentAction}>
      <button type="button" className={s.payButton} disabled={pending || paid} onClick={() => {
        if (paymentStarted.current) return;
        paymentStarted.current = true;
        setMessage("");
        start(async () => {
          const result = await payHomeAction(group).catch(() => null);
          if (result?.ok && result.paid) {
            setPaid(true);
            if (dialog.current) dialog.current.showModal();
            else router.refresh();
          } else {
            paymentStarted.current = false;
            setMessage(retryMessage);
          }
        });
      }}>
        <Wallet size={17} aria-hidden="true" />
        {paid ? (ar ? "تم الدفع" : "Paid") : pending ? (ar ? "جارٍ التحقق…" : "Checking payment…") :
          (ar ? "الدفع من المحفظة" : "Pay from wallet")}
      </button>
      {message && <p className={s.paymentMessage} role="status">{message}</p>}
      <dialog ref={dialog} className={s.paymentDialog} aria-labelledby="visit-payment-success-title" aria-describedby="visit-payment-success-description" onClose={() => router.refresh()}>
        <div className={s.successMark} aria-hidden="true"><span /><span /><span /><span /><Check size={34} strokeWidth={2.6} /></div>
        <h2 id="visit-payment-success-title">{ar ? "تم الدفع بنجاح" : "Payment successful"}</h2>
        <p id="visit-payment-success-description">{ar ? "تم تأكيد دفع الزيارة المنزلية من محفظتك." : "Your wallet payment for this home visit is confirmed."}</p>
        <div className={s.successReference}>{ar ? "مرجع الحجز" : "Booking reference"} <bdi>#{reference}</bdi></div>
        <button type="button" className={s.payButton} onClick={() => dialog.current?.close()}>{ar ? "تم" : "Done"}</button>
      </dialog>
    </div>
  );
}

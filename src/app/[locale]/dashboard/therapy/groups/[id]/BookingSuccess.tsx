"use client";

import { useEffect, useRef } from "react";
import { Check } from "lucide-react";
import s from "../../therapy-history.module.css";

export default function BookingSuccess({ ar }: { ar: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    const url = new URL(window.location.href);
    url.searchParams.delete("booked");
    window.history.replaceState(window.history.state, "", url);
  }, []);
  return <dialog ref={ref} className={s.dialog} aria-labelledby="therapy-booked-title">
    <div className={s.mark}><Check size={34} aria-hidden="true" /></div>
    <h2 id="therapy-booked-title">{ar ? "تم حجز جلسات العلاج" : "Your therapy sessions are booked"}</h2>
    <p>{ar ? "يمكنك مراجعة مواعيدك وتفاصيل كل جلسة هنا." : "You can review your appointments and session details here."}</p>
    <button className={s.action} type="button" onClick={() => ref.current?.close()}>{ar ? "عرض الجلسات" : "View sessions"}</button>
  </dialog>;
}

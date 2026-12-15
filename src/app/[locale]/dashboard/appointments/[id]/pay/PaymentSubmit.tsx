"use client";
import { useFormStatus } from "react-dom";
import { ArrowRight, LoaderCircle } from "lucide-react";
import s from "./payment.module.css";
export default function PaymentSubmit({ ar }: { ar: boolean }) {
  const { pending } = useFormStatus();
  return <button className={s.primary} disabled={pending} aria-busy={pending}>
    {pending ? <LoaderCircle size={18} className={s.spinner}/> : <ArrowRight size={18}/>}
    {pending ? (ar ? "جارٍ المتابعة بأمان..." : "Continuing securely...") : (ar ? "المتابعة للدفع" : "Continue to payment")}
  </button>;
}

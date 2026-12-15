// Translate presentation only; never rewrite the gateway identifiers sent to APIs.
export function customerPaymentText(value: string | null | undefined, locale: string): string {
  const ar = locale === "ar";
  return (value ?? "")
    .replace(/my[\s_-]*fatoorah|ماي\s*فاتور[هة]/gi, ar ? "دفع إلكتروني" : "Digital payment")
    .replace(/tamara|تمارا/gi, ar ? "التقسيط" : "Instalments");
}

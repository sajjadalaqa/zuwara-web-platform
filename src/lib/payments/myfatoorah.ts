// Browser-safe gateway callback helpers. Only the backend can confirm payment.
export type MyFatoorahResult = {
  paymentId?: string;
  redirectionUrl?: string;
  sessionId?: string;
  paymentCompleted?: boolean;
  isSuccess?: boolean;
};
const hosts = new Set(["sa.myfatoorah.com", "demo.myfatoorah.com", "portal.myfatoorah.com", "portal.sa.myfatoorah.com"]);
export function myFatoorahPaymentId(response: MyFatoorahResult, expectedSessionId?: string, expectedCheckoutId?: string): string | undefined {
  if (expectedSessionId && response.sessionId && response.sessionId !== expectedSessionId) return;
  const valid = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{1,200}$/.test(value);
  if (valid(response.paymentId)) return response.paymentId;
  if (!response.redirectionUrl) return;
  try {
    const url = new URL(response.redirectionUrl);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return;
    // COMPLETE_PAYMENT can return the merchant's configured backend callback URL.
    // Only extract a reference; never navigate to it or trust it as proof of payment.
    const merchantReturn = expectedCheckoutId && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(expectedCheckoutId) &&
      url.hostname === "dashboard.zuwara.sa" && url.pathname === "/api/booking-payments/" + expectedCheckoutId + "/return";
    if (!hosts.has(url.hostname) && !merchantReturn) return;
    const id = url.searchParams.get("paymentId") ?? url.searchParams.get("PaymentId");
    if (valid(id)) return id;
  } catch { /* Ignore malformed URLs; never infer success from a callback. */ }
}

export function checkoutCanPay(row: { status: string; paid: boolean; expires_at?: string | null }): boolean {
  if (row.paid || row.status !== "pending") return false;
  if (!row.expires_at) return true;
  const expires = Date.parse(row.expires_at);
  return Number.isFinite(expires) && expires > Date.now();
}

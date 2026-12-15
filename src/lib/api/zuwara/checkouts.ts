import "server-only";
import { patientApi } from "@/lib/auth/session";
import { ZuwaraV2Error } from "./v2";
export type Checkout = { checkout_id: string; appointment_id: number; status: string; paid: boolean; amount: string | number; currency: string; session_id: string | null; checkout_url: string | null; payment_method?: string; gateway?: "myfatoorah" | "tamara"; booking_type?: string; expires_at?: string | null };
function id(value: string) { if (!/^[A-Za-z0-9-]{1,100}$/.test(value)) throw new Error("Invalid checkout."); return value; }
function checkout(data: Checkout) {
  if (!data.checkout_id || !Number.isSafeInteger(data.appointment_id) || data.appointment_id < 1 || typeof data.paid !== "boolean" ||
      data.currency !== "SAR" || !Number.isFinite(Number(data.amount)) || Number(data.amount) < 0) throw new Error("Invalid checkout response.");
  id(data.checkout_id); return { checkout_id: data.checkout_id, appointment_id: data.appointment_id, status: data.status, paid: data.paid,
    amount: data.amount, currency: data.currency, session_id: data.session_id, checkout_url: data.checkout_url, payment_method: data.payment_method, gateway: data.gateway, booking_type: data.booking_type, expires_at: data.expires_at };
}
export function checkoutUrl(value: string) {
  const url = new URL(value);
  const approved = url.hostname === "tamara.co" || url.hostname.endsWith(".tamara.co") ||
    ["demo.myfatoorah.com", "sa.myfatoorah.com", "portal.myfatoorah.com", "portal.sa.myfatoorah.com"].includes(url.hostname);
  if (!approved || url.protocol !== "https:" || url.username || url.password || url.port) throw new Error("Invalid checkout destination.");
  return url.href;
}
export async function readCheckout(checkoutId: string) {
  const { data } = await patientApi<Checkout>("/checkouts/" + id(checkoutId));
  const row = checkout(data);
  if (row.checkout_id !== checkoutId) throw new Error("Checkout mismatch.");
  return row;
}
export async function startCheckout(appointmentId: string, method: string) {
  if (!/^[1-9]\d*$/.test(appointmentId) || !["myfatoorah", "tamara"].includes(method)) throw new Error("Invalid payment selection.");
  const { data } = await patientApi<Checkout>("/appointments/" + appointmentId + "/checkout", { method: "POST", body: { payment_method: method } });
  return checkout(data);
}
export async function checkoutSession(checkoutId: string) {
  const before = await readCheckout(checkoutId);
  if (before.paid || before.status !== "pending" || before.gateway === "tamara" ||
      (before.expires_at && (!Number.isFinite(Date.parse(before.expires_at)) || Date.parse(before.expires_at) <= Date.now()))) {
    throw new Error("Checkout cannot accept another payment. Refresh status or contact support.");
  }
  const { data } = await patientApi<Checkout>("/checkouts/" + id(checkoutId) + "/session", { method: "POST", body: {} });
  const row = checkout(data);
  if (row.checkout_id !== checkoutId || row.paid || row.status === "review_required" || !row.session_id) throw new Error("Invalid payment session.");
  return { sessionId: row.session_id };
}
export async function confirmCheckout(checkoutId: string, paymentId?: string) {
  if (paymentId !== undefined && !/^[A-Za-z0-9_-]{1,256}$/.test(paymentId)) throw new Error("Invalid payment reference.");
  await patientApi("/checkouts/" + id(checkoutId) + "/confirm", { method: "POST", body: paymentId ? { payment_id: paymentId } : {} });
  return readCheckout(checkoutId);
}



export async function payAppointmentWallet(appointmentId: string) {
  if (!/^[1-9]\d*$/.test(appointmentId)) throw new Error("Invalid appointment.");
  const { data } = await patientApi<{ appointment: { id: number; status: { code: number } }; requires_payment: boolean; replayed: boolean }>(
    "/appointments/" + appointmentId + "/pay-wallet", { method: "POST", body: {} });
  if (data.appointment?.id !== Number(appointmentId) || data.requires_payment !== false || data.appointment.status.code === 7) {
    throw new Error("Payment needs verification. Check appointment status before retrying.");
  }
  return data;
}

export type PaymentOptions = {
  appointment_id: number; payment_deadline: string | null; can_switch_method: boolean; has_invoice: boolean; invoice_url: string | null;
  checkout: { checkout_id: string; status: string; payment_method: string; expires_at: string | null; can_resume: boolean } | null;
};
export async function readPaymentOptions(appointmentId: string) {
  if (!/^[1-9]\d*$/.test(appointmentId)) throw new Error("Invalid appointment.");
  const { data } = await patientApi<PaymentOptions>("/appointments/" + appointmentId + "/payment-options");
  if (!Number.isSafeInteger(data.appointment_id) || typeof data.can_switch_method !== "boolean" || typeof data.has_invoice !== "boolean") throw new Error("Invalid payment options.");
  if (data.checkout) id(data.checkout.checkout_id);
  return { ...data, invoice_url: data.invoice_url ? checkoutUrl(data.invoice_url) : null };
}
export async function continueAppointmentPayment(appointmentId: string, method: string) {
  if (!["wallet", "myfatoorah", "tamara"].includes(method)) throw new Error("Invalid payment method.");
  const options = await readPaymentOptions(appointmentId);
  if (options.has_invoice) throw new ZuwaraV2Error(409, "EXISTING_GATEWAY_PAYMENT");
  const existing = options.checkout;
  if (existing) {
    if (["paid", "verifying", "review_required"].includes(existing.status) || (method === existing.payment_method && existing.can_resume)) {
      return { checkoutId: existing.checkout_id };
    }
    if (!options.can_switch_method) throw new ZuwaraV2Error(409, "PAYMENT_METHOD_CHANGE_UNAVAILABLE");
    if (method !== existing.payment_method) {
      const { data } = await patientApi<Checkout & { appointment_id: number; appointment_status?: number }>("/checkouts/" + id(existing.checkout_id) + "/method", { method: "POST", body: { payment_method: method } });
      if (method === "wallet") {
        if (data.appointment_id !== Number(appointmentId) || data.appointment_status === undefined || data.appointment_status === 7) throw new Error("Wallet payment requires verification.");
        return { checkoutId: null };
      }
      return { checkoutId: checkout(data).checkout_id };
    }
  }
  if (method === "wallet") { await payAppointmentWallet(appointmentId); return { checkoutId: null }; }
  return { checkoutId: (await startCheckout(appointmentId, method)).checkout_id };
}

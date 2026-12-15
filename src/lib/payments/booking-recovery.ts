export type BookingRecoveryQuote = { token: string; payableHalalas: number; currency: string; breakdown?: { service: number; discount: number; subtotal: number; tax: number } };
type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;
export function bookingRecoveryKey(identity: string, doctorId: number): string {
  return "zuwara-booking-intent:" + encodeURIComponent(identity) + ":" + doctorId;
}
export function readBookingRecovery(storage: Storage, key: string): BookingRecoveryQuote | null {
  const raw = storage.getItem(key);
  if (!raw) return null;
  const value = JSON.parse(raw) as BookingRecoveryQuote;
  if (!value || typeof value.token !== "string" || !value.token || value.token.length > 15000 ||
      !Number.isSafeInteger(value.payableHalalas) || value.payableHalalas < 0 || value.currency !== "SAR") {
    throw new Error("Invalid saved booking intent. Check appointment history before booking again.");
  }
  return {token: value.token, payableHalalas: value.payableHalalas, currency: value.currency};
}
export function retainBookingRecovery(storage: Storage, key: string, quote: BookingRecoveryQuote): void {
  const existing = readBookingRecovery(storage, key);
  if (existing && existing.token !== quote.token) throw new Error("Recover the existing booking first.");
  // The token is backend-bound encrypted data; do not store clinical text or credentials here.
  storage.setItem(key, JSON.stringify({token:quote.token,payableHalalas:quote.payableHalalas,currency:quote.currency}));
}

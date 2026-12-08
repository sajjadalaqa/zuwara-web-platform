import "server-only";
import { patientApi } from "@/lib/auth/session";
import { unstable_rethrow } from "next/navigation";

export async function loadWalletBalance() {
  try {
    const { data } = await patientApi<{ balance_halalas: number; currency: string }>("/wallet");
    if (!data || !Number.isSafeInteger(data.balance_halalas) || data.balance_halalas < 0 || !/^[A-Z]{3}$/.test(data.currency)) return null;
    return { balanceHalalas: data.balance_halalas, currency: data.currency };
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
}

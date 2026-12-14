"use server";
import {availabilityDiagnostic,type AvailabilityStage,type CoverageContext} from "@/lib/cart/availability-errors";
import { randomUUID } from "node:crypto";
import { getLocale } from "next-intl/server";
import { unstable_rethrow } from "next/navigation";
import { CartError, prepareCart, cartSlots, previewCart, createCart, payCart, resumeCart, type CartInput } from "@/lib/api/d4h/cart";
import { D4hV2Error } from "@/lib/api/d4h/v2";
async function action<T>(run:(locale:string)=>Promise<T>,creating=false,stage?:()=>AvailabilityStage,coverage?:()=>CoverageContext|undefined) {
  try {return {ok:true as const,value:await run(await getLocale())};}
  catch(error){unstable_rethrow(error);const code=error instanceof CartError?error.code:error instanceof D4hV2Error?error.code:"CHECKOUT_UNAVAILABLE";
    const rejected=error instanceof D4hV2Error&&(error.status===422||["SLOT_UNAVAILABLE","INVALID_ADDRESS","SERVICE_UNAVAILABLE","ADDRESS_OUTSIDE_ZONE"].includes(error.code));
    const diagnostic=stage?availabilityDiagnostic(stage(),code,error instanceof D4hV2Error?error.status:undefined,error instanceof D4hV2Error?error.requestId:undefined,error instanceof CartError?error.reason:undefined,error instanceof D4hV2Error?error.validationFields:undefined,coverage?.()):undefined;
    if(diagnostic)console.error("[service-checkout] "+JSON.stringify(diagnostic));
    return {ok:false as const,code,uncertain:creating&&!rejected,...(diagnostic?{diagnostic}:{})};}
}
export async function prepareCartAction(lines:unknown){return action(locale=>prepareCart(lines,locale));}
export async function cartSlotsAction(lines:unknown,providerId:number,date:string,addressId:number){let stage:AvailabilityStage="request",coverage:CoverageContext|undefined;return action(locale=>cartSlots(lines,providerId,date,locale,addressId,(value,context)=>{stage=value;if(context)coverage=context;}),false,()=>stage,()=>coverage);}
export async function previewCartAction(input:CartInput){return action(locale=>previewCart(input,locale));}
export async function createCartAction(token:string){return action(locale=>createCart(token,locale),true);}
export async function payCartAction(receipt:string){return action(locale=>payCart(receipt,locale));}

export async function resumeCartAction(receipt:string){return action(()=>resumeCart(receipt));}

export async function lookupCartAddressAction(query: string | { lat: number; long: number }) {
  const requestId = randomUUID();
  const result = await action(async locale => {
    const { readD4hSession, requireSession } = await import("@/lib/auth/session");
    await requireSession();
    const patient = await readD4hSession();
    if (!patient) throw new CartError("D4H_SESSION_UNAVAILABLE");

    const api = new URL(process.env.D4H_V2_API_BASE_URL ?? "https://dashboardvisit.zuwara.sa/api/platform/v2");
    const base = process.env.VISIT_GEOCODER_URL?.trim();
    const url = base ? new URL(base) : new URL(api.pathname.replace(/\/$/, "") + "/geocoder", api.origin);
    if (url.protocol !== "https:" || url.origin !== api.origin || url.username || url.password || url.search || url.hash) {
      throw new CartError("GEOCODER_UNAVAILABLE");
    }

    const search = typeof query === "string";
    url.pathname = url.pathname.replace(/\/$/, "") + (search ? "/search" : "/reverse");
    url.searchParams.set("language", locale === "ar" ? "ar" : "en");
    if (search) {
      const text = query.trim();
      if (text.length < 3 || text.length > 1000) throw new CartError("INVALID_ADDRESS");
      url.searchParams.set("q", text);
      url.searchParams.set("format", "json");
    } else {
      if (!query || !Number.isFinite(query.lat) || !Number.isFinite(query.long) || Math.abs(query.lat) > 90 || Math.abs(query.long) > 180) {
        throw new CartError("INVALID_ADDRESS");
      }
      url.searchParams.set("lat", String(query.lat));
      url.searchParams.set("lon", String(query.long));
    }
    const operation = search ? "search" : "reverse";
    const response = await fetch(url, {
      headers: { Accept: "application/json", Authorization: `Bearer ${patient.access_token}`, "X-Request-ID": requestId },
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
    }).catch(error => {
      console.error("[checkout-geocoder]", { requestId, operation, outcome: error instanceof Error && error.name === "TimeoutError" ? "timeout" : "network-error" });
      throw new CartError("GEOCODER_UNAVAILABLE");
    });
    if (!response.ok) {
      console.error("[checkout-geocoder]", { requestId, operation, status: response.status });
      throw new CartError("GEOCODER_UNAVAILABLE");
    }
    const data: unknown = await response.json().catch(() => null);
    if ((search && !Array.isArray(data)) || (!search && (!data || typeof data !== "object" || Array.isArray(data)))) {
      throw new CartError("GEOCODER_UNAVAILABLE");
    }
    const rows: unknown[] = Array.isArray(data) ? data : [data];
    const matches = rows.slice(0, 5).flatMap(value => {
      if (!value || typeof value !== "object") return [];
      const row = value as Record<string, unknown>;
      const label = [row.display_name, row.formatted_address, row.label, row.address]
        .find((value): value is string => typeof value === "string" && !!value.trim())
        ?? (structuredAddressLabel(row.address, !search) || (!search ? structuredAddressLabel(row, true) : ""));
      if (typeof label !== "string" || !label.trim()) return [];
      const point = search ? { lat: coordinate(row.lat ?? row.latitude), long: coordinate(row.lon ?? row.lng ?? row.longitude) } : { lat: query.lat, long: query.long };
      if (!Number.isFinite(point.lat) || !Number.isFinite(point.long) || Math.abs(point.lat) > 90 || Math.abs(point.long) > 180) return [];
      return [{ label: label.trim().slice(0, 1000), ...point, needsPin: row.needs_pin === true || coordinate(row.place_rank) < 26 }];
    });
    if (!search && !matches.length) {
      console.warn("[checkout-geocoder]", { requestId, operation, outcome: "no-address-label" });
      throw new CartError("GEOCODER_NO_ADDRESS");
    }
    return matches;
  });
  if (result.ok) return result;
  console.warn("[checkout-geocoder]", { requestId, operation: typeof query === "string" ? "search" : "reverse", code: result.code });
  return { ...result, requestId };
}

function structuredAddressLabel(value: unknown, allowLocality: boolean) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  const address = value as Record<string, unknown>;
  const text = (part: unknown) => typeof part === "string" ? part.trim() : "";
  const street = [text(address.house_number), text(address.road) || text(address.street)].filter(Boolean).join(" ");
  if (!street && !allowLocality) return "";
  const district = text(address.neighbourhood) || text(address.suburb) || text(address.city_district);
  const city = text(address.city) || text(address.town) || text(address.village) || text(address.municipality) || text(address.locality) || text(address.county);
  if (!street && !district && !city) return "";
  return [...new Set([street, district, city, text(address.postcode), text(address.country)].filter(Boolean))].join(", ");
}

function coordinate(value: unknown) {
  return typeof value === "number" || (typeof value === "string" && value.trim()) ? Number(value) : NaN;
}

export async function saveCartAddressAction(fd: FormData, addressId?: number) {
  return action(async locale => {
    const { addressBody } = await import("@/lib/api/patient-dashboard");
    const { d4hPatientApi } = await import("@/lib/api/d4h/patient");
    if (addressId !== undefined && (!Number.isSafeInteger(addressId) || addressId < 1)) throw new CartError("INVALID_ADDRESS");
    let body: ReturnType<typeof addressBody>;
    try { body = addressBody(fd); } catch { throw new CartError("INVALID_ADDRESS"); }
    const { legacyPinLabel } = await import("@/lib/cart/address-location");
    if (legacyPinLabel(body.address)) throw new CartError("INVALID_ADDRESS");
    const response = await d4hPatientApi<{ id?: number }>("/patients/addresses" + (addressId ? "/" + addressId : ""), {
      method: addressId ? "PATCH" : "POST",
      body,
      locale,
    });
    const id = addressId ?? response.data?.id;
    if (typeof id !== "number" || !Number.isSafeInteger(id) || id < 1) throw new CartError("ADDRESS_ID_MISSING");
    return { id, label: body.address, locationState: "coordinates-present" as const };
  });
}

export async function cartWalletBalanceAction() {
  const { loadWalletBalance } = await import("../dashboard/wallet/balance");
  return action(() => loadWalletBalance());
}

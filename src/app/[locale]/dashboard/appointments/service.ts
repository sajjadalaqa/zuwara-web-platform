import "server-only";
import { cache } from "react";
import { patientApi } from "@/lib/auth/session";
import { ZuwaraV2Error } from "@/lib/api/zuwara/v2";
import { allAppointments, startsAt, therapyGroupId, isTherapyAppointment, loadAppointment, decimalHalalas, type AppointmentResource } from "@/lib/api/zuwara/appointments";
import { halalas } from "@/lib/api/pagination";
import { STATUSES } from "./types";
import type { ActionResult, Appointment, AppointmentDetail, AppointmentFilters, AppointmentListEntry, AppointmentsResult, StatusFilter, TimelineKey } from "./types";
export const PAGE_SIZE = 6;
const statuses = ["pending", "accepted", "completed", "declined", "cancelled", "reopened", "reassigned", "unpaid"] as const;
function view(row: AppointmentResource, locale: string): Appointment {
  return { id: String(row.id), number: row.appointment_number, status: statuses[row.status.code],
    type: row.consultation_type === "online" ? "consultation" : "visit", startsAt: startsAt(row),
    durationMin: Number.isInteger(row.scheduled.duration_minutes) && Number(row.scheduled.duration_minutes) > 0 ? row.scheduled.duration_minutes : null, provider: { id: row.doctor ? String(row.doctor.id) : "",
      name: (locale === "ar" ? row.doctor?.name_ar : undefined) || row.doctor?.name || "—", specialty: "", avatarUrl: row.doctor?.image_url ?? undefined },
    price: halalas(row.amount.payable_halalas) / 100, currency: row.amount.currency,
    paymentStatus: row.status.code === 7 ? "unpaid" : "unknown" };
}
export async function getAppointments(filters: AppointmentFilters, locale: string): Promise<AppointmentsResult> {
  const query = filters.q.trim().toLocaleLowerCase(locale);
  const [appointments, therapy] = await Promise.all([
    allAppointments(),
    allAppointments("therapy").catch(error => {
      if (!(error instanceof ZuwaraV2Error) || error.status === 401 || error.status === 403) throw error;
      return [];
    }),
  ]);

  const rows = new Map(appointments.map(row => [row.id, row]));
  for (const row of therapy) {
    const existing = rows.get(row.id);
    if (!existing || therapyGroupId(row)) rows.set(row.id, row);
  }
  const groups = new Map<string, { groupId: string | null; sessions: Appointment[]; total: number }>();
  for (const row of rows.values()) {
    const groupId = therapyGroupId(row);
    const key = groupId ?? String(row.id);
    const group = groups.get(key) ?? { groupId, sessions: [], total: 0 };
    group.sessions.push(view(row, locale));
    const expected = row.therapy?.total_sessions;
    if (groupId && typeof expected === "number" && Number.isSafeInteger(expected)) {
      group.total = Math.max(group.total, expected);
    }
    groups.set(key, group);
  }

  const matches = (appointment: Appointment) =>
    !query || [appointment.number, appointment.provider.name].some(value => value.toLocaleLowerCase(locale).includes(query));
  const entries = Array.from(groups.values()).flatMap(group => {
    const matching = group.sessions.filter(matches);
    if (!matching.length) return [];
    const sorted = [...group.sessions].sort((a, b) =>
      (a.startsAt || "~").localeCompare(b.startsAt || "~") || Number(a.id) - Number(b.id),
    );
    const first = sorted[0];
    const entry: AppointmentListEntry = group.groupId
      ? { kind: "therapy-package", groupId: group.groupId, first, sessionCount: Math.max(group.total, sorted.length) }
      : { kind: "appointment", appointment: first };
    const latest = sorted.filter(session => session.startsAt).at(-1) ?? first;
    return [{ entry, latest, statuses: new Set(matching.map(session => session.status)) }];
  }).sort((a, b) => b.latest.startsAt.localeCompare(a.latest.startsAt) || Number(b.latest.id) - Number(a.latest.id));

  const counts = { all: entries.length, ...Object.fromEntries(STATUSES.map(status => [
    status, entries.filter(group => group.statuses.has(status)).length,
  ])) } as Record<StatusFilter, number>;
  const filtered = filters.status === "all" ? entries : entries.filter(group => group.statuses.has(filters.status as Appointment["status"]));
  const page = Math.min(Math.max(1, filters.page), Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
  return { items: filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(group => group.entry), total: filtered.length, page, pageSize: PAGE_SIZE, counts };
}
export async function cancelAppointment(id: string, key: string): Promise<ActionResult> {
  if (!/^[1-9]\d*$/.test(id) || !/^[a-f0-9-]{36}$/i.test(key)) return { ok: false, error: "not_found" };
  try {
    await patientApi("/appointments/" + id + "/cancel", { method: "POST", idempotencyKey: key, body: { reason: "Cancelled by patient through the website." } });
    return { ok: true };
  } catch (error) {
    if (!(error instanceof ZuwaraV2Error)) throw error;
    return { ok: false, error: error.status === 404 ? "not_found" : error.status === 409 ? "not_cancellable" : "generic" };
  }
}
function optionalMoney(value: unknown): number | undefined {
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  try { return decimalHalalas(String(value)) / 100; } catch { return undefined; }
}
export const getAppointment = cache(async (id: string, locale: string): Promise<AppointmentDetail | null> => {
  if (!/^[1-9]\d*$/.test(id)) return null;
  try {
    const [row, { data: history }, { data: cancellation }] = await Promise.all([
      loadAppointment(id),
      patientApi<{ events: { action: string; new_status: number | null; created_at: string }[] }>("/appointments/" + id + "/timeline").catch(error => {
        if (!(error instanceof ZuwaraV2Error)) throw error;
        return { data: { events: [] } };
      }),
      patientApi<{ eligible: boolean }>("/appointments/" + id + "/cancellation").catch(error => {
        if (!(error instanceof ZuwaraV2Error)) throw error;
        return { data: { eligible: false } };
      }),
    ]);
    const timeline: AppointmentDetail["timeline"] = [];
    const keys: Record<number, TimelineKey> = { 0: "booked", 1: "accepted", 2: "completed", 3: "declined", 4: "cancelled", 5: "reopened", 6: "reassigned", 7: "unpaid" };
    for (const event of Array.isArray(history?.events) ? history.events : []) {
      const key = event.new_status === null ? undefined : keys[event.new_status];
      if (key && Number.isFinite(Date.parse(event.created_at))) timeline.push({ key, at: event.created_at });
    }
    if (!timeline.some(e => e.key === "booked") && Number.isFinite(Date.parse(row.created_at))) timeline.push({ key: "booked", at: row.created_at });
    timeline.sort((a,b) => a.at.localeCompare(b.at));
    const discount = optionalMoney(row.amount.discount);
    const subtotal = optionalMoney(row.amount.subtotal);
    const fee = optionalMoney(row.amount.tax);
    let canJoin = false, videoUnavailable = false;
    if (row.consultation_type === "online") {
      try { canJoin = (await patientApi<{ can_join: boolean }>("/appointments/" + id + "/video")).data?.can_join === true; }
      catch (error) { if (!(error instanceof ZuwaraV2Error)) throw error; videoUnavailable = true; }
    }
    return { ...view(row, locale), isTherapy: isTherapyAppointment(row), videoUnavailable, createdAt: row.created_at, notes: row.problem ?? undefined, cancellable: cancellation?.eligible === true,
      meetingUrl: canJoin ? (locale === "ar" ? "/ar" : "") + "/dashboard/appointments/" + id + "/video" : undefined,
      timeline, payment: { method: "—", subtotal: subtotal !== undefined && discount !== undefined && subtotal >= discount ? subtotal - discount : undefined, discount, fee, total: halalas(row.amount.payable_halalas) / 100 } };
  } catch (error) { if (error instanceof ZuwaraV2Error && error.status === 404) return null; throw error; }
});

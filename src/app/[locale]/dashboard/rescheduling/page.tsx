import { getUiText } from "@/i18n/server-ui-text";
import Link from "next/link";
import { getLocale } from "next-intl/server";
import { careList, type Reschedule } from "@/lib/api/zuwara/care";
import {
  currency,
  stamp,
} from "../_care/ui";
import Respond from "./Respond";
import { fullDate, timeStr } from "../appointments/format";
import { CalendarClock, CalendarDays, Clock3, ArrowUpRight, SlidersHorizontal, Wallet } from "lucide-react";
import ui from "./rescheduling.module.css";
function scheduleStamp(date: string, time: string) {
  const normalized = time?.match(/^(\d{2}):?(\d{2})(?::\d{2})?$/);
  return date && normalized ? date + "T" + normalized[1] + ":" + normalized[2] + ":00+03:00" : "";
}

export default async function ReschedulingPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    status?: string;
    kind?: string;
    appointment_id?: string;
  }>;
}) {
  const uiText = await getUiText();
  const sp = await searchParams,
    ar = (await getLocale()) === "ar",
    prefix = ar ? "/ar" : "",
    locale = ar ? "ar" : "en",
    query = new URLSearchParams();
  if (["pending", "approved", "rejected"].includes(sp.status || ""))
    query.set("status", sp.status!);
  if (["normal", "therapy"].includes(sp.kind || ""))
    query.set("kind", sp.kind!);
  if (sp.appointment_id && /^[1-9]\d*$/.test(sp.appointment_id))
    query.set("appointment_id", sp.appointment_id);
  const data = await careList<Reschedule>(
    "/reschedule-requests",
    Number(sp.page) || 1,
    query,
  );
  function pageHref(page: number) { const q=new URLSearchParams(query); q.set("page",String(page)); return prefix+"/dashboard/rescheduling?"+q; }
  return (
    <div className={ui.page} dir={ar?"rtl":"ltr"}>
<header className={ui.header}><span className={ui.headerIcon}><CalendarClock size={25}/></span><div><h1>{ar?"\u0625\u0639\u0627\u062f\u0629 \u0627\u0644\u062c\u062f\u0648\u0644\u0629":"Reschedule requests"}</h1><p>{ar?"\u064a\u0628\u0642\u0649 \u0645\u0648\u0639\u062f\u0643 \u0643\u0645\u0627 \u0647\u0648 \u062d\u062a\u0649 \u0627\u0644\u0645\u0648\u0627\u0641\u0642\u0629 \u0639\u0644\u0649 \u0627\u0644\u0637\u0644\u0628.":"Keep track of time changes. Your appointment stays the same until a request is approved."}</p></div></header>
<nav data-care-journeys="" className={ui.nav} aria-label={uiText("Care journeys")}>{[[uiText("Therapy"),"therapy"],[uiText("Rescheduling"),"rescheduling"],["Follow-ups","follow-ups"],[uiText("Benefits"),"benefits"],[uiText("Home visits"),"home-visits"]].map(([label,path])=><Link key={path} href={prefix+"/dashboard/"+path} aria-current={path==="rescheduling"?"page":undefined}>{label}</Link>)}</nav>
      <form className={ui.filters}><span className={ui.filterIcon}><SlidersHorizontal size={19}/></span>
        <label>
          {uiText("Status")}{" "}<select name="status" defaultValue={sp.status || ""}>
            <option value="">{uiText("All")}</option>
            {["pending", "approved", "rejected"].map((v) => (
              <option key={v} value={v}>{uiText(v)}</option>
            ))}
          </select>
        </label>
        <label>
          {uiText("Kind")}{" "}<select name="kind" defaultValue={sp.kind || ""}>
            <option value="">{uiText("All")}</option>
            <option value="normal">{uiText("Normal")}</option>
            <option value="therapy">{uiText("Therapy")}</option>
          </select>
        </label>
        {sp.appointment_id ? (
          <input
            type="hidden"
            name="appointment_id"
            value={sp.appointment_id}
          />
        ) : null}
        <button>{uiText("Apply filters")}</button>
      </form>
      <div className={ui.cards}>{data.items.map((item) => (
        <section className={ui.card} key={item.id}><header className={ui.cardHead}><div className={ui.identity}><span><CalendarClock size={21}/></span><div>
          <h2>
            {item.appointment_number || "Appointment " + item.appointment_id}
          </h2><p>{uiText("Request #")}{item.id} &middot; {item.kind}</p></div></div><span className={ui.status} data-status={item.status}>{item.status}</span></header><div className={ui.body}>
<div className={ui.schedule}>
  {[item.previous, item.requested].map((selection, index) => {
    const requested = index === 1;
    const Icon = requested ? CalendarClock : CalendarDays;
    const scheduled = scheduleStamp(selection.date, selection.time);
    return (
      <div className={requested ? ui.timeBox + " " + ui.requested : ui.timeBox} key={index}>
        <span><Icon size={17} aria-hidden="true" />{uiText(requested ? "Requested appointment" : "Previous appointment")}</span>
        <strong>{fullDate(scheduled, locale)}</strong>
        <p><Clock3 size={15} aria-hidden="true" />{timeStr(scheduled, locale)}{selection.duration_minutes != null && <span>&middot; {selection.duration_minutes} {uiText("min")}</span>}</p>
      </div>
    );
  })}
</div>
{(item.reason || item.reject_reason) && (
  <div className={ui.requestNotes}>
    {item.reason && <p className={ui.reason}><strong>{uiText("Reason:")}{" "}</strong>{item.reason}</p>}
    {item.reject_reason && <p className={ui.reason}><strong>{uiText("Rejection reason")}{" "}</strong>{item.reject_reason}</p>}
  </div>
)}
{(item.payment.extra_paid_halalas > 0 || item.payment.credit_used_halalas > 0 || item.payment.required_upgrade_halalas > 0) && (
  <details className={ui.details}>
    <summary><Wallet size={16} aria-hidden="true" />{ar ? "ملخص الدفع" : "Payment summary"}</summary>
    <dl className={ui.paymentFacts}>
      {item.payment.extra_paid_halalas > 0 && <div><dt>{uiText("Extra paid")}</dt><dd>{currency(item.payment.extra_paid_halalas, item.payment.currency, ar)}</dd></div>}
      {item.payment.credit_used_halalas > 0 && <div><dt>{uiText("Credit used")}</dt><dd>{currency(item.payment.credit_used_halalas, item.payment.currency, ar)}</dd></div>}
      {item.payment.required_upgrade_halalas > 0 && <div><dt>{uiText("Upgrade required")}</dt><dd>{currency(item.payment.required_upgrade_halalas, item.payment.currency, ar)}</dd></div>}
    </dl>
  </details>
)}
          {item.kind === "therapy" &&
          item.status === "pending" &&
          ["doctor", "consultant"].includes(item.requested_by) ? (
            <div className={ui.response}><Respond id={String(item.id)} /></div>
          ) : null}
        </div><footer className={ui.footer}>          <Link
            href={prefix + "/dashboard/appointments/" + item.appointment_id}
          >
            {uiText("Appointment details")}{" "}<ArrowUpRight size={16}/>
          </Link>
<span>{uiText("Updated")}{" "}{stamp(item.updated_at, ar)}</span></footer></section>
      ))}</div>
      {!data.items.length ? (
        <div className={ui.empty}><CalendarClock size={30}/><h2>{uiText("No matching requests")}</h2><p>{uiText("Try another status or appointment type to find a request.")}</p></div>
      ) : null}
      <div className={ui.pagination}><nav aria-label={uiText("Reschedule request pages")}><span>{uiText("Page")}{" "}{data.page} &middot; {data.total} {uiText("requests")}</span>{data.page>1&&<Link href={pageHref(data.page-1)}>{uiText("Previous")}</Link>}{data.hasMore&&<Link href={pageHref(data.page+1)}>{uiText("Next")}</Link>}</nav>
      </div>
    </div>
  );
}

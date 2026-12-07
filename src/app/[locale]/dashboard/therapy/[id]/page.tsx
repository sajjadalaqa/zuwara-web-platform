import { getUiText } from "@/i18n/server-ui-text";
import { patientApi } from "@/lib/auth/session";
import { getLocale } from "next-intl/server";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Brain, CalendarDays, Check, ChevronDown, Clock3, Flag, HeartHandshake, Sparkles, Target, Video } from "lucide-react";
import { planDetails, planDoctors } from "@/lib/api/zuwara/care";
import { bilingual, currency } from "../../_care/ui";
import TherapyBooking from "./TherapyBooking";
import { pendingCareIntent } from "../../_care/commands";
import s from "./detail.module.css";
async function loadWalletBalance() {
  try {
    const { data } = await patientApi<{ balance_halalas: number; currency: string }>("/wallet");
    if (!data || !Number.isSafeInteger(data.balance_halalas) || data.balance_halalas < 0 || !/^[A-Z]{3}$/.test(data.currency)) return null;
    return { balanceHalalas: data.balance_halalas, currency: data.currency };
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
}

export default async function PlanPage({params}:{params:Promise<{id:string}>}) {
 const uiText=await getUiText(),{id}=await params,ar=(await getLocale())==="ar",prefix=ar?"/ar":"";
 const [plan,doctors,pending,dependents,walletBalance]=await Promise.all([planDetails(id),planDoctors(id),pendingCareIntent("therapy"),patientApi<{id:number}[]>("/patients/dependents"),loadWalletBalance()]);
 const copy=(en:string,arabic:string)=>ar?arabic:en;
 return <div className={s.page} dir={ar?"rtl":"ltr"}>
  <div className={s.topline}><Link href={prefix+"/dashboard/therapy"} className={s.back}><ArrowLeft size={16}/>{copy("All therapy plans","\u062c\u0645\u064a\u0639 \u0627\u0644\u062e\u0637\u0637 \u0627\u0644\u0639\u0644\u0627\u062c\u064a\u0629")}</Link><span>{uiText("Plan reference")} #{plan.id}</span></div>
  <header className={s.hero}><div className={s.heroCopy}><span className={s.eyebrow}><Sparkles size={14}/>{copy("YOUR WELLBEING, ONE SESSION AT A TIME","\u0639\u0627\u0641\u064a\u062a\u0643\u060c \u062e\u0637\u0648\u0629 \u0628\u062e\u0637\u0648\u0629")}</span><h1>{bilingual(plan.title,ar)}</h1>{plan.description&&<p>{bilingual(plan.description,ar)}</p>}<div className={s.heroActions}><a href="#therapy-booking" className={s.primary}>{uiText("Book therapy sessions")}<ArrowUpRight size={17}/></a><span><Video size={16}/>{copy("Online consultations","\u0627\u0633\u062a\u0634\u0627\u0631\u0627\u062a \u0639\u0646 \u0628\u064f\u0639\u062f")}</span></div></div><div className={s.heroArt} aria-hidden="true"><div className={s.orbit}/><div className={s.artIcon}><Brain size={58} strokeWidth={1.25}/></div><span className={s.artSpark}><Sparkles size={22}/></span><span className={s.artHeart}><HeartHandshake size={25}/></span></div></header>
  <div className={s.stats}><div><span className={s.statIcon}><CalendarDays size={21}/></span><div><small>{uiText("Sessions")}</small><strong>{new Intl.NumberFormat(ar?"ar-SA":"en").format(plan.total_sessions)}</strong></div></div><div><span className={s.statIcon}><Clock3 size={21}/></span><div><small>{copy("Session durations","\u0645\u062f\u0629 \u0627\u0644\u062c\u0644\u0633\u0627\u062a")}</small><strong>{plan.durations?.length?plan.durations.map(d=>d.duration_minutes).join(" / "):"\u2014"}<em>{uiText("minutes")}</em></strong></div></div><div><span className={s.statIcon}><Check size={21}/></span><div><small>{uiText("Session count recommended")}</small><strong className={s.statText}>{plan.recommended_session_count ? new Intl.NumberFormat(ar?"ar-SA":"en").format(plan.recommended_session_count) : plan.sessions_recommended ? uiText("Yes") : uiText("No")}</strong></div></div></div>
  <section className={s.panel}><div className={s.sectionHeading}><div><span className={s.eyebrow}>{copy("PLAN YOUR CARE","\u062e\u0637\u0637 \u0644\u0631\u0639\u0627\u064a\u062a\u0643")}</span><h2>{uiText("Session prices")}</h2></div><span className={s.softLabel}><Clock3 size={14}/>{uiText("Price per session")}</span></div><div className={s.prices}>{plan.durations?.length?plan.durations.map(d=><article key={d.duration_minutes} className={s.priceCard}><span className={s.duration}><Clock3 size={18}/><strong>{d.duration_minutes}</strong> {uiText("minutes")}</span><p>{currency(d.price_per_session_halalas,d.currency,ar)}</p><small>{uiText("Price per session")}</small></article>):<p className={s.muted}>{uiText("Not provided.")}</p>}</div></section>
  <div className={s.twoCol}>{[{title:uiText("Milestones"),items:plan.milestones,Icon:Flag},{title:uiText("Goals"),items:plan.goals,Icon:Target}].map(({title,items,Icon})=><section className={s.panel} key={title}><div className={s.sectionHeading}><h2><span className={s.headingIcon}><Icon size={20}/></span>{title}</h2></div><div className={s.timeline}>{items?.length?items.map((item,index)=><article className={s.timelineItem} key={item.id}><span className={s.marker}>{String(index+1).padStart(2,"0")}</span><div><h3>{bilingual(item.title,ar)}</h3><p>{bilingual(item.description,ar)}</p></div></article>):<p className={s.muted}>{uiText("Not provided.")}</p>}</div></section>)}</div>
  <section className={s.panel}><div className={s.sectionHeading}><div><span className={s.eyebrow}>{copy("A LITTLE MORE CLARITY","\u0625\u062c\u0627\u0628\u0627\u062a \u0644\u0623\u0633\u0626\u0644\u062a\u0643")}</span><h2>{uiText("Frequently asked questions")}</h2></div></div><div className={s.faqs}>{plan.faqs?.length?plan.faqs.map(faq=><details key={faq.id}><summary>{bilingual(faq.question,ar)}<ChevronDown size={18}/></summary><p>{bilingual(faq.answer,ar)}</p></details>):<p className={s.muted}>{uiText("Not provided.")}</p>}</div></section>
  <TherapyBooking plan={plan} doctors={doctors} pending={pending} walletBalance={walletBalance} dependents={dependents.data.map(row=>row.id)}/>

 </div>;
}

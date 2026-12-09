"use client";
import {useEffect,useRef,useState} from "react";
import {CalendarDays,Check,ChevronLeft,ChevronRight,Clock3,Globe2,LoaderCircle,X} from "lucide-react";
import premium from "./BookingExperience.module.css";
import {experienceCopy} from "@/lib/cart/experience-copy";
import {schedulingCopy} from "@/lib/cart/scheduling-copy";
import {todayInTimezone,scheduleNow,selectableBookingTime} from "@/lib/cart/scheduling";
import ClockTimeField from "./ClockTimeField";
import {cartSlotsAction} from "@/app/[locale]/cart/actions";
import {availabilityDiagnostic,availabilityError,type AvailabilityDiagnostic} from "@/lib/cart/availability-errors";
import {cartError} from "@/lib/cart/copy";
import {bookingCopy} from "@/lib/cart/booking-copy";
import {selectionKey,type CartSelection} from "@/lib/cart/model";
import type {CartAvailability} from "@/lib/api/d4h/cart";
import baseStyles from "./Cart.module.css";
const s={...baseStyles,...premium};
export default function BookingTimePicker({lines,providerId,addressId,locale,initialDate,initialTime="",onSelect,onClose,onEditAddress}:{lines:CartSelection[];providerId:number;addressId:number;locale:string;initialDate:string;initialTime?:string;onEditAddress?:()=>void;onSelect:(date:string,time:string,value:CartAvailability)=>void;onClose:()=>void}){
 const t=bookingCopy(locale),u=experienceCopy(locale),c=schedulingCopy(locale),dialog=useRef<HTMLDialogElement>(null);
 const [date,setDate]=useState(initialDate||todayInTimezone("Asia/Riyadh")),[time,setTime]=useState(initialTime),[retry,setRetry]=useState(0);
 const [phase,setPhase]=useState<"date"|"time">("date");
 const [month,setMonth]=useState(()=>date.slice(0,7));
 const [tick,setTick]=useState(()=>Date.now());
 const [clock,setClock]=useState(()=>({timezone:"Asia/Riyadh",serverTime:null as string|null,receivedAt:Date.now(),loaded:false}));
 const [response,setResponse]=useState<{key:string;value?:CartAvailability;error?:string;code?:string;diagnostic?:AvailabilityDiagnostic}|null>(null);
 const key=selectionKey(lines)+"/"+providerId+"/"+addressId+"/"+date+"/"+retry;
 useEffect(()=>{const node=dialog.current;node?.showModal();return()=>node?.close();},[]);
 useEffect(()=>{const timer=setInterval(()=>setTick(Date.now()),30000);return()=>clearInterval(timer);},[]);
 useEffect(()=>{let active=true;cartSlotsAction(lines,providerId,date,addressId).then(result=>{if(!active)return;if(result.ok){setClock({timezone:result.value.timezone,serverTime:result.value.serverTime,receivedAt:Date.now(),loaded:true});setResponse({key,value:result.value});}else setResponse({key,code:result.code,error:result.diagnostic?availabilityError(result.diagnostic,locale,cartError(result.code,locale)):cartError(result.code,locale),diagnostic:result.diagnostic});}).catch(()=>{if(active)setResponse({key,error:availabilityError(availabilityDiagnostic("request","ACTION_REQUEST_FAILED"),locale,cartError("CHECKOUT_UNAVAILABLE",locale)),diagnostic:availabilityDiagnostic("request","ACTION_REQUEST_FAILED")});});return()=>{active=false;};},[lines,providerId,addressId,date,key,locale]);
 const current=response?.key===key?response:null,value=current?.value;
 const now=scheduleNow(clock.serverTime,clock.receivedAt,tick),minimum=todayInTimezone(clock.timezone,0,now),maximum=todayInTimezone(clock.timezone,60,now);
 const addressError=["ADDRESS_OUTSIDE_ZONE","ADDRESS_NOT_COVERED","SERVICE_ZONE_MISMATCH","INVALID_ADDRESS"].includes(current?.code??"");
 const ar=locale==="ar";
 const dateTitle=ar?"اختر تاريخ الزيارة":"Select booking date";
 const timeTitle=ar?"اختر وقت الزيارة":"Select booking time";
 const monthDate=new Date(month+"-01T12:00:00Z");
 const firstWeekday=monthDate.getUTCDay();
 const offsetMonth=(offset:number)=>new Date(Date.UTC(monthDate.getUTCFullYear(),monthDate.getUTCMonth()+offset,1,12)).toISOString().slice(0,7);
 const days=new Date(Date.UTC(monthDate.getUTCFullYear(),monthDate.getUTCMonth()+1,0)).getUTCDate();
 const dateFormat=new Intl.DateTimeFormat(locale,{weekday:"short",month:"short",day:"numeric",timeZone:"UTC"});
 const pickDate=(day:string)=>{if(day!==date){setDate(day);setTime("");}setMonth(day.slice(0,7));};
 const clockMode=phase==="time"&&value?.schedulingMode==="clock_picker";
 const canSelect=!!value&&date>=minimum&&date<=maximum&&selectableBookingTime(value,date,time,now);
 return <dialog ref={dialog} className={s.timeDialog} data-clock-layout={clockMode||undefined} aria-labelledby="booking-slot-title" onCancel={event=>{event.preventDefault();onClose();}}>
 <div className={s.dialogShell}>
 <div className={s.dialogHeading}><div className={s.dialogTitle}><span className={s.dialogIcon}>{phase==="date"?<CalendarDays size={21}/>:<Clock3 size={21}/>}</span><h2 id="booking-slot-title">{phase==="date"?dateTitle:timeTitle}</h2></div><button type="button" className={s.secondary} onClick={onClose} aria-label={t.close}><X size={16}/><span>{t.close}</span></button></div>
 <div className={s.dialogBody}>
 {phase==="date"?<>
 <p className={s.calendarSelected}>{dateFormat.format(new Date(date+"T12:00:00Z"))}</p>
 <div className={s.calendarToolbar}><strong>{new Intl.DateTimeFormat(locale,{month:"long",year:"numeric",timeZone:"UTC"}).format(monthDate)}</strong>
   <button type="button" aria-label={ar?"الشهر السابق":"Previous month"} disabled={offsetMonth(-1)<minimum.slice(0,7)} onClick={()=>setMonth(offsetMonth(-1))}>{ar?<ChevronRight/>:<ChevronLeft/>}</button>
   <button type="button" aria-label={ar?"الشهر التالي":"Next month"} disabled={offsetMonth(1)>maximum.slice(0,7)} onClick={()=>setMonth(offsetMonth(1))}>{ar?<ChevronLeft/>:<ChevronRight/>}</button>
 </div>
 <div className={s.calendarGrid} role="group" aria-label={u.chooseDate}>
   {Array.from({length:7},(_,index)=><span key={index}>{new Intl.DateTimeFormat(locale,{weekday:"narrow",timeZone:"UTC"}).format(new Date(Date.UTC(2024,0,7+index,12)))}</span>)}
   {Array.from({length:firstWeekday},(_,index)=><span key={"blank-"+index}/>)}
   {Array.from({length:days},(_,index)=>{const day=month+"-"+String(index+1).padStart(2,"0");return <button type="button" key={day} aria-label={dateFormat.format(new Date(day+"T12:00:00Z"))} aria-pressed={day===date} aria-current={day===minimum?"date":undefined} disabled={day<minimum||day>maximum} onClick={()=>pickDate(day)}>{new Intl.NumberFormat(locale).format(index+1)}</button>;})}
 </div>
 </>:<>
 <div className={s.timeDateBar}>
   <CalendarDays size={19} aria-hidden="true"/>
   <div><strong>{dateFormat.format(new Date(date+"T12:00:00Z"))}</strong>
   <span className={s.dialogTimezone}><Globe2 size={12} aria-hidden="true"/>{clock.loaded?c.timezone+": "+clock.timezone:c.timezonePending}</span></div>
   <button type="button" className={s.secondary} onClick={()=>setPhase("date")}>{ar?"تغيير التاريخ":"Change date"}</button>
 </div>
 {value&&!clockMode&&<h3 className={s.timeTitle}><Clock3 size={19}/>{t.chooseTime}</h3>}
 {!current?<div role="status" className={s.loadingState}><LoaderCircle size={25}/>{t.loading}</div>:current.error?<div role="alert" className={s.alert}>{current.error}{current.diagnostic&&<details><summary>{locale==="ar"?"\u062a\u0641\u0627\u0635\u064a\u0644 \u0627\u0644\u062f\u0639\u0645":"Support details"}</summary><code dir="ltr">{[current.diagnostic.stage,current.diagnostic.code,current.diagnostic.status?"HTTP "+current.diagnostic.status:null,current.diagnostic.reason,current.diagnostic.coverage?"provider: "+current.diagnostic.coverage.providerId+", address: "+current.diagnostic.coverage.addressId+", "+current.diagnostic.coverage.locationState:null,current.diagnostic.validationFields?.length?"fields: "+current.diagnostic.validationFields.join(", "):null,current.diagnostic.requestId].filter(Boolean).join(" / ")}</code>{current.diagnostic.coverage?.selectionPreview&&<code dir="ltr">{JSON.stringify(current.diagnostic.coverage.selectionPreview)}</code>}</details>}{addressError&&onEditAddress?<><p>{ar?"تحقق من موقع العنوان أو اختر عنواناً أو مقدم خدمة آخر.":"Check the saved pin, or choose another address or provider."}</p><div className={s.links}><button type="button" className={s.secondary} onClick={onEditAddress}>{ar?"تصحيح موقع العنوان":"Correct address location"}</button><button type="button" className={s.secondary} onClick={onClose}>{t.close}</button></div></>:<button type="button" className={s.secondary} onClick={()=>setRetry(n=>n+1)}>{t.retry}</button>}</div>:value?.schedulingMode==="clock_picker"?<ClockTimeField presentation="dialog" schedule={value} date={date} time={time} locale={locale} now={now} onChange={setTime}/>:value&&!value.slots.length?<div role="status" className={s.emptyState}><CalendarDays size={28}/><p>{t.empty}</p></div>:<div className={s.slots} role="group" aria-label={t.chooseTime}>{value?.slots.map(slot=><button type="button" key={slot} aria-pressed={slot===time} className={slot===time?s.primary:s.secondary} onClick={()=>setTime(slot)}>{slot}</button>)}</div>}
 </>}
 </div>
 <div className={s.timeDialogFooter}>
 {phase==="date"?<button type="button" className={s.primary} disabled={date<minimum||date>maximum} onClick={()=>setPhase("time")}>{ar?"متابعة إلى الوقت":"Continue to time"}{ar?<ChevronLeft size={17}/>:<ChevronRight size={17}/>}</button>:
 <button type="button" className={s.primary} disabled={!canSelect} onClick={()=>{
   if(value&&date>=minimum&&date<=maximum&&selectableBookingTime(value,date,time,scheduleNow(clock.serverTime,clock.receivedAt)))onSelect(date,time,value);
 }}><Check size={18}/>{t.select}</button>}
 </div></div></dialog>;
}

"use client";
import {useId,useRef,useState,type PointerEvent} from "react";
import {ChevronDown,Clock3,Keyboard} from "lucide-react";
import {futureBookingTime,zonedDateTime,type BookingSchedule} from "@/lib/cart/scheduling";
import {schedulingCopy} from "@/lib/cart/scheduling-copy";
import s from "./BookingExperience.module.css";

const pad=(value:number)=>String(value).padStart(2,"0");

export default function ClockTimeField({schedule,date,time,locale,now,disabled=false,presentation="inline",onChange}:{schedule:BookingSchedule;date:string;time:string;locale:string;now:number;disabled?:boolean;presentation?:"inline"|"dialog";onChange:(time:string)=>void}){
 const t=schedulingCopy(locale),ar=locale==="ar";
 const [unit,setUnit]=useState<"hour"|"minute">("hour");
 const [keyboard,setKeyboard]=useState(true);
 const timeInputId=useId();
 const timeListId=useId();
 const timeListTrigger=useRef<HTMLButtonElement>(null);
 const [listOpen,setListOpen]=useState(false);
 function closeTimeList(){
   setListOpen(false);
   timeListTrigger.current?.focus();
 }
 const current=zonedDateTime(schedule.timezone,now);
 const [hour,minute]=(time||"00:00").split(":").map(Number);
 const hours=unit==="hour",selected=hours?hour:minute;
 const choices=Array.from({length:hours?24:12},(_,i)=>hours?i:i*5);
 const [draft,setDraft]=useState<{text:string;period:"AM"|"PM"}>({text:"",period:"AM"});
 const typedTime=time?pad(hour%12||12)+":"+pad(minute):draft.text;
 const period=time?(hour>=12?"PM":"AM"):draft.period;
 const validInput=/^(?:0[1-9]|1[0-2]):[0-5][0-9]$/;
 function typeTime(text:string,nextPeriod:"AM"|"PM"){
   const normalized=text.replace(/[٠-٩۰-۹]/g,digit=>String(digit.charCodeAt(0)%16));
   const digits=normalized.replace(/[^0-9]/g,"").slice(0,4);
   const formatted=digits.length>2?digits.slice(0,2)+":"+digits.slice(2):digits;
   setDraft({text:formatted,period:nextPeriod});
   const convertedHour=Number(digits.slice(0,2))%12+(nextPeriod==="PM"?12:0);
   onChange(validInput.test(formatted)?pad(convertedHour)+":"+digits.slice(2):"");
 }
 const allowed=(h:number,m:number)=>futureBookingTime(date,pad(h)+":"+pad(m),schedule.timezone,now);
 const hourAllowed=(h:number)=>allowed(h,59);
 const invalid=!!time&&!allowed(hour,minute);
 function pick(value:number){
   if(disabled)return;
   if(hours){
     if(!hourAllowed(value))return;
     const nextMinute=allowed(value,minute)?minute:Number(current.time.slice(3))+1;
     onChange(pad(value)+":"+pad(nextMinute));setUnit("minute");
   }else if(allowed(hour,value))onChange(pad(hour)+":"+pad(value));
 }
 function pickBetweenMarks(event:PointerEvent<HTMLDivElement>){
   if(hours||event.button!==0)return;
   const rect=event.currentTarget.getBoundingClientRect();
   const x=event.clientX-rect.left-rect.width/2,y=event.clientY-rect.top-rect.height/2;
   if(Math.hypot(x,y)<rect.width*.2)return;
   pick((Math.round(Math.atan2(x,-y)*30/Math.PI)+60)%60);
 }
 const hourLabel=ar?"الساعة":"Hour",minuteLabel=ar?"الدقيقة":"Minute";
 const listHour=time?hour%12||12:12;
 const listMinute=time?minute:0;
 const periods=["AM","PM"] as const;
 function pickListTime(h:number,m:number,nextPeriod:"AM"|"PM"){
   typeTime(pad(h)+":"+pad(m),nextPeriod);
 }
 const suggestions=schedule.slots.filter(value=>futureBookingTime(date,value,schedule.timezone,now));
 return <div className={s.clockPicker} data-dialog-clock={presentation==="dialog"||undefined} data-keyboard={keyboard||undefined}>
   {!keyboard&&<div className={s.clockSettings}>
   <div className={s.clockReadout} dir="ltr">
     <button type="button" aria-label={hourLabel} aria-pressed={hours} disabled={disabled} onClick={()=>{setUnit("hour");setKeyboard(false);}}>{time?pad(hour):"––"}</button>
     <span aria-hidden="true">:</span>
     <button type="button" aria-label={minuteLabel} aria-pressed={!hours} disabled={disabled||!time} onClick={()=>{setUnit("minute");setKeyboard(false);}}>{time?pad(minute):"––"}</button>
   </div>
   <p className={s.clockHint}>{hours?(ar?"اختر الساعة":"Choose an hour"):(ar?"اختر الدقيقة على القرص":"Choose a minute on the dial")}</p>
   </div>}
   <div className={s.clockDisplay}>
   {keyboard?<div className={s.timeEntry} onKeyDown={event=>{if(event.key==="Escape"&&listOpen){event.preventDefault();event.stopPropagation();closeTimeList();}}}>
     <label htmlFor={timeInputId}>{t.clock}</label>
     <div className={s.timeInputControl} dir="ltr">
       <input id={timeInputId} type="text" inputMode="numeric" autoComplete="off" dir="ltr" placeholder="HH:MM"
       value={typedTime} disabled={disabled} aria-invalid={invalid||(typedTime.length===5&&!validInput.test(typedTime))}
       onChange={event=>typeTime(event.target.value,period)}/>
       <button type="button" ref={timeListTrigger} className={s.timeOptions}
       aria-label={ar?"اختر من قائمة الأوقات":"Choose from time list"} aria-expanded={listOpen}
       aria-controls={timeListId} disabled={disabled}
       onClick={()=>setListOpen(open=>!open)}>
       <ChevronDown size={16} aria-hidden="true"/>
     </button>
     </div>
     <div className={s.timePeriod} role="group" aria-label={ar?"الفترة":"AM or PM"}>
       {(["AM","PM"] as const).map(value=><button key={value} type="button" disabled={disabled}
          aria-pressed={value===period} onClick={()=>typeTime(typedTime,value)}>
         {ar?(value==="AM"?"ص":"م"):value}
       </button>)}
     </div>
     <div id={timeListId} className={s.timeOptionsList} hidden={!listOpen} role="group" aria-label={ar?"الأوقات":"Times"}>
       {listOpen&&<>
         <div className={s.timeOptionColumn} role="group" aria-label={hourLabel}>
           <span>{hourLabel}</span>
           {Array.from({length:12},(_,i)=>i+1).map(value=><button type="button" key={value}
             disabled={disabled} aria-pressed={!!time&&value===listHour}
             onClick={()=>pickListTime(value,listMinute,period)}>{pad(value)}</button>)}
         </div>
         <div className={s.timeOptionColumn} role="group" aria-label={minuteLabel}>
           <span>{minuteLabel}</span>
           {Array.from({length:60},(_,i)=>i).map(value=><button type="button" key={value}
             disabled={disabled} aria-pressed={!!time&&value===listMinute}
             onClick={()=>pickListTime(listHour,value,period)}>{pad(value)}</button>)}
         </div>
         <div className={s.timeOptionColumn} role="group" aria-label={ar?"الفترة":"AM or PM"}>
           <span>{ar?"الفترة":"Period"}</span>
           {periods.map(value=><button type="button" key={value}
             disabled={disabled} aria-pressed={value===period}
             onClick={()=>time?pickListTime(listHour,listMinute,value):typeTime(typedTime,value)}>
             {ar?(value==="AM"?"ص":"م"):value}
           </button>)}
         </div>
       </>}
     </div>
   </div>:
   <div className={s.clockDial} data-unit={unit} dir="ltr" role="group" aria-label={hours?hourLabel:minuteLabel} onPointerUp={pickBetweenMarks}>
     <span className={s.dialTicks} aria-hidden="true"/>
     {time&&<i aria-hidden="true" style={{height:hours&&selected>=12?"26%":"40%",transform:"translateX(-50%) rotate("+((selected%(hours?12:60))*(hours?30:6))+"deg)"}}/>}
     {choices.map(value=>{
       const angle=value*(hours?Math.PI/6:Math.PI/30);
       const radius=hours&&value>=12?26:40;
       return <button key={value} type="button" style={{left:50+Math.sin(angle)*radius+"%",top:50-Math.cos(angle)*radius+"%"}}
        aria-pressed={!!time&&value===selected} disabled={disabled||(hours?!hourAllowed(value):!allowed(hour,value))} onClick={event=>{if(hours||event.detail===0)pick(value);}}>{pad(value)}</button>;
     })}
   </div>}
   </div>
   <button type="button" className={s.clockMode} disabled={disabled} onClick={()=>{setListOpen(false);setKeyboard(current=>!current);}}>
     {keyboard?<Clock3 size={17}/>:<Keyboard size={17}/>}
     {keyboard?(ar?"استخدم القرص":"Choose with clock"):(ar?"أدخل الوقت بلوحة المفاتيح":"Enter time with keyboard")}
   </button>
   {invalid&&<p className={s.alert} role="alert">{t.future}</p>}
   {!!suggestions.length&&<div className={s.slots} role="group" aria-label={t.suggestions}>{suggestions.map(value=><button type="button" className={value===time?s.primary:s.secondary} aria-pressed={value===time} key={value} disabled={disabled} onClick={()=>onChange(value)}>{value}</button>)}</div>}
 </div>;
}

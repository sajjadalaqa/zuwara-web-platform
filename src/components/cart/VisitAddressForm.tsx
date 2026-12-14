"use client";
/* eslint-disable @next/next/no-img-element -- Map tiles render at their native 256px size. */
import {useEffect,useRef,useState} from "react";
import {MapPin,Navigation,CheckCircle2,LoaderCircle,Plus,Minus,ArrowUp,ArrowDown,ArrowLeft,ArrowRight,Pencil,Map as MapIcon,MapPinOff} from "lucide-react";
import {lookupCartAddressAction,saveCartAddressAction} from "@/app/[locale]/cart/actions";
import {legacyPinLabel} from "@/lib/cart/address-location";
import {experienceCopy} from "@/lib/cart/experience-copy";
import {locateVisit,VisitLocationError,type VisitLocation} from "@/lib/cart/geolocation";
import premium from "./BookingExperience.module.css";
import {bookingCopy} from "@/lib/cart/booking-copy";
import {cartError} from "@/lib/cart/copy";
import type {HomeAddress} from "@/lib/api/d4h/bookings";
import baseStyles from "./Cart.module.css";
const s={...baseStyles,...premium};
const tileSize=256;
const arabicMapStyle = process.env.NEXT_PUBLIC_MAPBOX_ARABIC_STYLE?.trim();

function mapboxTileRoot(locale: string) {
 const style = locale === "ar" && arabicMapStyle && /^[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+$/.test(arabicMapStyle)
  ? arabicMapStyle
  : "mapbox/streets-v12";
 return "https://api.mapbox.com/styles/v1/" + style + "/tiles";
}
type Point={lat:number;long:number};
type Match=Point & {label:string;needsPin:boolean};
const project=(p:Point,z:number)=>{const scale=tileSize*2**z,lat=Math.max(-85,Math.min(85,p.lat))*Math.PI/180;return {x:(p.long+180)/360*scale,y:(1-Math.log(Math.tan(lat)+1/Math.cos(lat))/Math.PI)/2*scale};};
const unproject=(x:number,y:number,z:number):Point=>{const scale=tileSize*2**z;return {lat:Math.atan(Math.sinh(Math.PI*(1-2*y/scale)))*180/Math.PI,long:((x/scale*360)%360+360)%360-180};};
export default function VisitAddressForm({locale,disabled,editing,mapboxToken="",initialMode="text",takeInitialLocation,onSaved,onBusyChange}:{locale:string;disabled:boolean;editing?:HomeAddress;mapboxToken?:string;initialMode?:"text"|"map"|"current";takeInitialLocation?:()=>Promise<VisitLocation>|null;onSaved:(address:HomeAddress)=>void;onBusyChange:(busy:boolean)=>void}){
 const t=bookingCopy(locale),u=experienceCopy(locale),[lat,setLat]=useState(editing?.legacyPin?.lat.toFixed(6)??""),[long,setLong]=useState(editing?.legacyPin?.long.toFixed(6)??""),[map,setMap]=useState(initialMode==="map"),[center,setCenter]=useState<Point>(editing?.legacyPin??{lat:24.7136,long:46.6753}),[zoom,setZoom]=useState(13),[busy,setBusy]=useState(false),[locating,setLocating]=useState(false),[error,setError]=useState("");
 const [address,setAddress]=useState(editing&&!legacyPinLabel(editing.label)?editing.label:"");
 const [details,setDetails]=useState("");
 const [mapFailed,setMapFailed]=useState(false);
 const showMap=map&&!!mapboxToken&&!mapFailed;
 const ar=locale==="ar";
 const labels=ar?{
  address:"عنوان الزيارة",mapAddress:"الموقع المحدد",details:"تفاصيل المنزل والشارع",detailsHint:"رقم المنزل، الشارع، المبنى أو الشقة (اختياري)",
  lookup:"جاري البحث عن عنوان الموقع…",
 }:{
  address:"Visit address",mapAddress:"Selected location",details:"House and street details",detailsHint:"House number, street, building, or apartment (optional)",
  lookup:"Looking up the selected location…",
 };
 const copy=ar?{
   manual:"إدخال العنوان يدوياً",verify:"جارٍ التحقق من العنوان…",results:"اختر العنوان المطابق",noMatches:"لم نجد عنواناً مطابقاً. أضف اسم الشارع والحي أو حدد الموقع على الخريطة.",
   lookupFailed:"البحث عن العناوين غير متاح حالياً. استخدم موقعك الحالي أو أدخل إحداثيات الموقع.",
   namePin:"اكتب عنوان الشارع والمبنى للموقع المحدد.",refine:"حدد المبنى على الخريطة لتأكيد موقع الزيارة.",
   savedUnconfirmed:"تعذر تأكيد حفظ العنوان. أعد تحميل العناوين قبل المحاولة مرة أخرى.",
 }:{
   manual:"Type address manually",verify:"Checking address…",results:"Choose the matching address",noMatches:"No matching address found. Add the street and district, or choose the location on the map.",
   lookupFailed:"Address lookup is temporarily unavailable. Use your current location or enter the location coordinates.",
   namePin:"Enter the street and building address for this location.",refine:"Set the pin on the building to confirm the visit location.",
   savedUnconfirmed:"The saved address could not be confirmed. Reload your addresses before saving again.",
 };
 const tooLong=ar?"اختصر عنوان الزيارة وتفاصيله إلى ١٠٠٠ حرف.":"Shorten the address and details to 1,000 characters.";
 const [matches,setMatches]=useState<Match[]>([]),[searching,setSearching]=useState(false),[needsPin,setNeedsPin]=useState(false);
 const [saveUnconfirmed,setSaveUnconfirmed]=useState(false);
 const locationRequest=useRef(0),manualLabel=useRef(false),addressInput=useRef<HTMLTextAreaElement>(null),startedLocation=useRef(false);
 useEffect(()=>()=>{locationRequest.current++;},[]);
 const valid=lat!==""&&long!==""&&Number.isFinite(Number(lat))&&Number.isFinite(Number(long))&&Math.abs(Number(lat))<=90&&Math.abs(Number(long))<=180;
 const pixel=project(center,zoom),tileX=Math.floor(pixel.x/tileSize),tileY=Math.floor(pixel.y/tileSize);
 const pin=valid?project({lat:Number(lat),long:Number(long)},zoom):null;
 function choose(p:Point){
  setLat(String(p.lat));setLong(String(p.long));setMatches([]);setNeedsPin(false);setError("");
 }
 async function lookup(query:string|Point){
  const search=typeof query==="string";
  const typedAddress=manualLabel.current?address.trim():"";
  setSearching(true);setError("");setMatches([]);onBusyChange(true);
  if(!search&&!typedAddress)setAddress("");
  try{
   const result=await lookupCartAddressAction(query);
   if(search){
    if(!result.ok){setError(result.code==="D4H_SESSION_UNAVAILABLE"||result.code==="INVALID_ADDRESS"?cartError(result.code,locale):copy.lookupFailed);return;}
    const match=result.value.length===1?result.value[0]:undefined;
    if(match&&!match.needsPin)return match;
    setMatches(result.value);
    if(!result.value.length)setError(copy.noMatches);
    return;
   }
   if(!result.ok){
    const message=result.code==="D4H_SESSION_UNAVAILABLE"
     ?cartError(result.code,locale)
     :result.code==="GEOCODER_NO_ADDRESS"
      ?(ar?"لم نجد اسمًا لهذا الموقع. أدخل عنوان الزيارة يدويًا.":"No address was found for this location. Enter the visit address manually.")
      :(ar?"تعذر تحديد اسم الموقع. حاول مرة أخرى أو أدخل عنوان الزيارة.":"Could not look up the address. Try again or enter the visit address manually.");
    setError(`${message} ${ar?"المرجع":"Reference"} ${result.requestId}`);
    return;
   }
   const match=result.value[0];
   if(match&&!legacyPinLabel(match.label)){
    if(typedAddress&&typedAddress!==match.label)setDetails(current=>current?[current,typedAddress].join(", "):typedAddress);
    setAddress(match.label);
    manualLabel.current=false;
   }else if(!typedAddress)setError(copy.namePin);
  }catch{if(search||!typedAddress)setError(search?copy.lookupFailed:copy.namePin);}
  finally{setSearching(false);onBusyChange(false);}
 }
 async function placePin(point:Point){
  choose(point);
  await lookup(point);
 }
 async function submit(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(disabled||busy||locating||searching||saveUnconfirmed||needsPin)return;
  const label=address.trim();
  const extra=details.trim();
  if(legacyPinLabel(label)){setError(copy.namePin);addressInput.current?.focus();return;}
  if(!label){
    setError(copy.namePin);
    addressInput.current?.focus();
    return;
  }
  const fd=new FormData(event.currentTarget);
  let point=valid?{lat:Number(lat),long:Number(long)}:undefined;
  if(!point&&!showMap)point=await lookup(label);
  if(!point)return;
  fd.set("lat",String(point.lat));
  fd.set("long",String(point.long));
  setBusy(true);onBusyChange(true);setError("");
  try{
   const fullAddress=extra&&extra!==label?extra+", "+label:label;
   if(fullAddress.length>1000){setError(tooLong);return;}
   fd.set("address",fullAddress);
   fd.delete("addressDetails");
   const result=await saveCartAddressAction(fd,editing?.id);
   if(!result.ok){
    if(result.code==="ADDRESS_ID_MISSING"){setSaveUnconfirmed(true);setError(copy.savedUnconfirmed);}
    else setError(cartError(result.code,locale));
    return;
   }
   onSaved(result.value);
  }catch{setError(cartError("CHECKOUT_UNAVAILABLE",locale));}
  finally{setBusy(false);onBusyChange(false);}
 }
 function move(dx:number,dy:number){setCenter(unproject(pixel.x+dx,pixel.y+dy,zoom));}
 async function locate(initialRequest?:Promise<VisitLocation>){const request=++locationRequest.current;setLocating(true);setError("");onBusyChange(true);try{const point=await (initialRequest??locateVisit(navigator.geolocation,window.isSecureContext));if(request!==locationRequest.current)return;choose(point);setCenter(point);setMap(false);await lookup(point);}catch(error){if(request!==locationRequest.current)return;const code=error instanceof VisitLocationError?error.code:"unavailable";setError(code==="denied"?u.permissionDenied:code==="timeout"?u.locationTimeout:code==="insecure"?u.locationInsecure:u.locationUnavailable);}finally{if(request===locationRequest.current){setLocating(false);onBusyChange(false);}}}
 const addressField=<label className={s.field+" "+s.addressField}>{valid&&!needsPin?labels.mapAddress:labels.address}<textarea ref={addressInput} name="address" maxLength={Math.max(0,1000-details.trim().length-(details.trim()?2:0))} value={address} onChange={event=>{manualLabel.current=!!event.target.value.trim();setAddress(event.target.value);setMatches([]);setError("");}} placeholder={valid?u.addressPlaceholder:ar?"رقم المنزل، اسم الشارع، الحي والمدينة":"House number, street, district, and city"}/></label>;
 const detailsField=<label className={s.field}>{labels.details}<input name="addressDetails" value={details} onChange={event=>setDetails(event.target.value)} placeholder={labels.detailsHint} maxLength={Math.max(0, Math.min(300,998-address.trim().length))}/></label>;
 const submitButton=<button type="submit" className={s.primary} disabled={needsPin||saveUnconfirmed||busy||locating||searching||(showMap?!valid:!address.trim())}>
   {searching?copy.verify:busy?"…":t.save}
 </button>;
 return <form className={s.addressForm} noValidate onSubmit={submit}><fieldset disabled={disabled||busy||locating||searching}>
 <div className={s.addressMethods} role="group" aria-label={ar?"طريقة إدخال العنوان":"Address entry method"}>
   <button type="button" data-active={!map||undefined} onClick={()=>{setMap(false);setMapFailed(false);requestAnimationFrame(()=>addressInput.current?.focus());}}>
     <span className={s.addressMethodIcon}><Pencil size={19} aria-hidden="true"/></span><span>{copy.manual}</span>
   </button>
   <button type="button" aria-expanded={showMap} data-active={showMap||undefined} onClick={()=>{setMap(!showMap);setMapFailed(false);}}>
     <span className={s.addressMethodIcon}><MapIcon size={19} aria-hidden="true"/></span><span>{showMap?t.close:t.map}</span>
   </button>
   <button type="button" disabled={locating} ref={node=>{
     if (!node || startedLocation.current) return;
     requestAnimationFrame(()=>{
      if (!node.isConnected || startedLocation.current) return;
      startedLocation.current=true;
      const initialRequest=takeInitialLocation?.();
      if (initialRequest || initialMode==="current") void locate(initialRequest??undefined);
     });
   }} onClick={()=>void locate()}>
     <span className={s.addressMethodIcon}>{locating?<LoaderCircle size={19} className={s.spinning} aria-hidden="true"/>:<Navigation size={19} aria-hidden="true"/>}</span>
     <span>{locating?u.findingLocation:t.location}</span>
   </button>
 </div>
 {map&&!showMap&&<div role="status" className={s.mapUnavailable}>
   <MapPinOff size={19} aria-hidden="true"/>
   <div>
     <strong>{ar?"الخريطة غير متاحة":"Map unavailable"}</strong>
     <p>{mapFailed?(ar?"حاول فتح الخريطة مرة أخرى، أو ابحث عن عنوانك أدناه.":"Try opening the map again or search for your address below."):(ar?"ابحث عن عنوانك أدناه أو استخدم موقعك الحالي.":"Type your address below or use your current location.")}</p>
   </div>
 </div>}
 {!showMap&&<div className={s.addressSearchPanel}>
   {valid&&!needsPin&&<div className={s.locationStatus} role="status">
     <CheckCircle2 size={19} aria-hidden="true"/><div><strong>{searching?labels.lookup:address.trim()||u.locationFound}</strong>
       {address.trim()&&<p>{u.locationReady}</p>}</div>
   </div>}
   <div className={!valid?s.addressSearchRow:undefined}>
     {addressField}
     {!valid&&submitButton}
   </div>
   {!valid&&<p className={s.note}>{ar?"أضف اسم الشارع والحي والمدينة حتى نتمكن من تحديد موقع الزيارة.":"Include the street, district, and city so we can locate your visit."}</p>}
   {valid&&!needsPin&&detailsField}
   {matches.length>0&&<div className={s.addressResults} role="group" aria-label={copy.results}>
     <strong>{copy.results}</strong>
     {matches.map((match,index)=><button key={index} type="button" className={s.secondary} onClick={()=>{
       choose(match);setCenter(match);setZoom(17);
       if(match.needsPin){setNeedsPin(true);setMap(true);setError(copy.refine);}
     }}><MapPin size={16} aria-hidden="true"/>{match.label}</button>)}
   </div>}
 </div>}
 {error&&!showMap&&<p role="alert" className={s.alert}>{error}</p>}
 {(locating||searching)&&<p role="status" className={s.note}>{locating?u.findingLocation:labels.lookup}</p>}
 {showMap&&<div className={s.mapPicker}><div className={s.mapToolbar}><p>{u.pinHint}</p><div className={s.mapControls}><button type="button" aria-label="Zoom in" onClick={()=>setZoom(z=>Math.min(18,z+1))}><Plus/></button><button type="button" aria-label="Zoom out" onClick={()=>setZoom(z=>Math.max(3,z-1))}><Minus/></button><button type="button" aria-label="Move north" onClick={()=>move(0,-160)}><ArrowUp/></button><button type="button" aria-label="Move south" onClick={()=>move(0,160)}><ArrowDown/></button><button type="button" aria-label="Move west" onClick={()=>move(-160,0)}><ArrowLeft/></button><button type="button" aria-label="Move east" onClick={()=>move(160,0)}><ArrowRight/></button></div></div>
 <button type="button" className={s.mapCanvas} aria-label={t.pin} onClick={event=>{const rect=event.currentTarget.getBoundingClientRect();void placePin(unproject(pixel.x+event.clientX-rect.left-rect.width/2,pixel.y+event.clientY-rect.top-rect.height/2,zoom));}} onKeyDown={event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();void placePin(center);}}}>
 {Array.from({length:15},(_,i)=>{
   const x=tileX+i%5-2,y=tileY+Math.floor(i/5)-1,tileCount=2**zoom;
   if(y<0||y>=tileCount)return null;
   const wrappedX=(x%tileCount+tileCount)%tileCount;
   return <img key={zoom+"/"+x+"/"+y}
     src={mapboxTileRoot(locale)+"/"+tileSize+"/"+zoom+"/"+wrappedX+"/"+y+"?access_token="+encodeURIComponent(mapboxToken)}
     alt="" draggable={false} width={tileSize} height={tileSize}
     onError={x===tileX&&y===tileY?()=>setMapFailed(true):undefined}
     style={{left:"calc(50% + "+(x*tileSize-pixel.x)+"px)",top:"calc(50% + "+(y*tileSize-pixel.y)+"px)"}}/>;
 })}
 {pin&&<span className={s.mapPin} style={{left:"calc(50% + "+(pin.x-pixel.x)+"px)",top:"calc(50% + "+(pin.y-pixel.y)+"px)"}}><MapPin size={32} fill="white"/></span>}</button><div className={s.mapFooter}>
   <a href="https://www.mapbox.com/" target="_blank" rel="noreferrer"><img src="/mapbox-logo.svg" width={65} height={20} alt="Mapbox"/></a>
   <a href="https://www.mapbox.com/about/maps" target="_blank" rel="noreferrer">&copy; Mapbox</a>
   <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">&copy; OpenStreetMap</a>
   <a href="https://apps.mapbox.com/feedback/" target="_blank" rel="noreferrer">{ar?"تحسين الخريطة":"Improve this map"}</a>
 </div>
 {valid&&!needsPin&&<>{addressField}{detailsField}</>}
 {error&&<p role="alert" className={s.alert}>{error}</p>}
 {submitButton}</div>}
 {!showMap&&<details className={s.coordinateDetails}><summary>{t.coordinates}</summary><div className={s.form}><label className={s.field}>{locale==="ar"?"\u062e\u0637 \u0627\u0644\u0639\u0631\u0636":"Latitude"}<input name="lat" type="number" step="any" min="-90" max="90" value={lat} onChange={event=>{setLat(event.target.value);setNeedsPin(false);}}/></label><label className={s.field}>{locale==="ar"?"\u062e\u0637 \u0627\u0644\u0637\u0648\u0644":"Longitude"}<input name="long" type="number" step="any" min="-180" max="180" value={long} onChange={event=>{setLong(event.target.value);setNeedsPin(false);}}/></label></div></details>}
 {!showMap&&valid&&submitButton}</fieldset></form>;
}

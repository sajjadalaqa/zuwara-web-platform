"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ShoppingCart, Trash2, Plus, Minus, CheckCircle2, LayoutGrid, ArrowRight, MapPin, LockKeyhole, CalendarDays, BriefcaseMedical, Building2, Wallet, Clock3, FileText, HeartPulse, ArrowLeft, Navigation, Pencil, RotateCw, ChevronDown, CircleCheck, ClipboardCheck, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { useServiceCart, useCartReady, setCartQuantity, completeCart } from "@/components/cart/store";
import BookingTimePicker from "@/components/cart/BookingTimePicker";
import VisitAddressForm from "@/components/cart/VisitAddressForm";
import { locateVisit, type VisitLocation } from "@/lib/cart/geolocation";
import {legacyPinLabel} from "@/lib/cart/address-location";
import {schedulingCopy} from "@/lib/cart/scheduling-copy";
import { experienceCopy } from "@/lib/cart/experience-copy";
import premium from "@/components/cart/BookingExperience.module.css";
import { bookingCopy } from "@/lib/cart/booking-copy";
import { cartCopy, cartError } from "@/lib/cart/copy";
import { itemKey, cartSelection, selectionKey, todayInRiyadh, readCart, CART_ITEMS_PATH, CART_KEY, QUANTITY_LIMIT, type CartItem, type CartSelection } from "@/lib/cart/model";
import type { CartOptions, CartQuote, CartGroup, CartAvailability } from "@/lib/api/d4h/cart";
import { prepareCartAction, previewCartAction, createCartAction, payCartAction, resumeCartAction, cartWalletBalanceAction, lookupCartAddressAction } from "./actions";
import baseStyles from "@/components/cart/Cart.module.css";
const styles={...baseStyles,...premium};

type Recovery={identity:string;token:string;lines:CartSelection[];receipt?:string};
const recoveryKey=(identity:string)=>"zuwara.service-checkout.v1."+identity;
function readRecovery(identity:string|null):Recovery|null {
  try{if(!identity)return null;const raw=localStorage.getItem(recoveryKey(identity));if(!raw||raw.length>40000)return null;const value=JSON.parse(raw);if(value.identity!==identity||typeof value.token!=="string"||!value.token||value.token.length>25000)return null;return {identity,token:value.token,lines:cartSelection(value.lines),...(typeof value.receipt==="string"&&value.receipt.length<2000?{receipt:value.receipt}:{})};}catch{return null;}
}
function saveRecovery(value:Recovery){try{const existing=readRecovery(value.identity);if(existing&&existing.token!==value.token)return false;localStorage.setItem(recoveryKey(value.identity),JSON.stringify(value));return true;}catch{return false;}}
function clearRecovery(identity:string){try{localStorage.removeItem(recoveryKey(identity));}catch{}}

const paymentsKey=(identity:string)=>"zuwara.service-payments.v1."+identity;
type PendingPayment=Pick<CartGroup,"id"|"receipt"|"amountHalalas">;
function readPayments(identity:string|null):PendingPayment[]{
  try{
    if(!identity)return [];
    const parsed:unknown=JSON.parse(localStorage.getItem(paymentsKey(identity))??"[]");
    if(!Array.isArray(parsed))return [];
    return parsed.filter((entry):entry is PendingPayment=>entry&&typeof entry.id==="string"&&typeof entry.receipt==="string"&&entry.receipt.length<=2000&&Number.isSafeInteger(entry.amountHalalas));
  }catch{return [];}
}
function updatePayments(identity:string,value:CartGroup){
  try{
    const entries=readPayments(identity).filter(entry=>entry.id!==value.id);
    if(!value.paid)entries.unshift({id:value.id,receipt:value.receipt,amountHalalas:value.amountHalalas});
    localStorage.setItem(paymentsKey(identity),JSON.stringify(entries));
    return entries;
  }catch{return null;}
}

export default function CartView({locale,identity,walletBalance=null,mapboxToken}:{locale:string;identity:string|null;mapboxToken?:string;walletBalance?:{balanceHalalas:number;currency:string}|null}) {
  const params=useSearchParams(); const viewItems=params.get("view")==="items";
  const cart=useServiceCart(),ready=useCartReady(),t=cartCopy(locale),ar=locale==="ar";
  const [busy,setBusy]=useState(false),operation=useRef(false);
  const [error,setError]=useState("");
  const [options,setOptions]=useState<CartOptions|null>(null),[optionsKey,setOptionsKey]=useState("");
  const [providerId,setProviderId]=useState(0),[addressId,setAddressId]=useState(0),[date,setDate]=useState(""),[time,setTime]=useState(""),[notes,setNotes]=useState("");
  const [selectedVisit,setSelectedVisit]=useState<CartAvailability|null>(null);
  const [step,setStep]=useState<"cart"|"provider"|"details">(params.get("bookingSignIn")==="success"&&params.get("bookingFlow")==="cart"?"provider":"cart"),[picker,setPicker]=useState(false),[addingAddress,setAddingAddress]=useState(false),[addressSaving,setAddressSaving]=useState(false);
  const b=bookingCopy(locale),u=experienceCopy(locale);
  const [editingAddress,setEditingAddress]=useState(false),[wallet,setWallet]=useState(walletBalance),[walletLoading,setWalletLoading]=useState(false);
  const [addressSource,setAddressSource]=useState<"text"|"map"|"current">("text"),[addressList,setAddressList]=useState(false);
  const [resolvedPins,setResolvedPins]=useState<Record<number,string|null>>({});
  const ui=ar?{
    locate:"تحديد موقع العنوان",changeAddress:"تعديل عنوان الزيارة",addressLocation:"أكِّد عنوان الزيارة قبل اختيار الوقت.",
    payment:"طريقة الدفع",wallet:"المحفظة",balance:"الرصيد المتاح",balanceError:"تعذر عرض الرصيد",refresh:"تحديث الرصيد",topUp:"شحن المحفظة",
    short:"اشحن محفظتك لتغطية إجمالي الحجز.",openWallet:"إدارة المحفظة",payHint:"يُطلب الدفع بعد تأكيد الحجز.",
    time:"الوقت",addressNeeded:"أضف عنوان الشارع",lookingUp:"جاري البحث عن العنوان…",switchAddress:"تغيير العنوان",editTime:"تعديل التاريخ والوقت",
  }:{
    locate:"Set address location",changeAddress:"Edit visit address",addressLocation:"Confirm the visit address before choosing a time.",
    payment:"Payment method",wallet:"Wallet",balance:"Available balance",balanceError:"Balance unavailable",refresh:"Refresh balance",topUp:"Top up wallet",
    short:"Top up your wallet to cover the booking total.",openWallet:"Manage wallet",payHint:"Payment is requested after you confirm the booking.",
    time:"Time",addressNeeded:"Add a street address",lookingUp:"Looking up street address…",switchAddress:"Change address",editTime:"Edit date and time",
  };
  const [quote,setQuote]=useState<CartQuote|null>(null),[recovery,setRecovery]=useState<Recovery|null>(null),[group,setGroup]=useState<CartGroup|null>(null);
  const checkoutLocation = useRef<Promise<VisitLocation> | null>(null);
  const reviewDialog=useRef<HTMLDialogElement>(null);
  const [payments,setPayments]=useState<PendingPayment[]>([]);
  useEffect(()=>{
    const sync=()=>{setRecovery(readRecovery(identity));setPayments(readPayments(identity));};
    const frame=requestAnimationFrame(sync);
    function onStorage(event:StorageEvent){
      if(identity&&(event.key===null||event.key===recoveryKey(identity)||event.key===paymentsKey(identity)))sync();
    }
    window.addEventListener?.("storage",onStorage);
    return()=>{cancelAnimationFrame(frame);window.removeEventListener?.("storage",onStorage);};
  },[identity]);
  const lines=useMemo(()=>cart.items.length?cartSelection(cart.items):[],[cart.items]),key=selectionKey(lines);
  const pendingCheckout=!!recovery;
  const showReceipt=!!group&&!viewItems;
  const showRecovery=!!recovery&&!group&&!viewItems;
  const stale=!!options&&key!==optionsKey;
  const showDetails=!viewItems&&!group&&!recovery&&step==="details"&&!stale&&!!lines.length;
  const showProvider=!viewItems&&!group&&!recovery&&(step==="provider"||(step==="details"&&stale))&&!!identity&&!!lines.length;
  const showCheckout=showProvider||showDetails;
  const showReview=showDetails&&!!quote;
  useEffect(()=>{
    const dialog=reviewDialog.current;
    if(showReview&&dialog&&!dialog.open)dialog.showModal();
  },[showReview]);
  const showCart=!showReceipt&&!showRecovery&&!showCheckout;
  const locked=busy||pendingCheckout;
  const backToCart=ar?"العودة إلى السلة":"Back to cart";
  const browseMore=ar?"تصفح المزيد من الخدمات":"Browse more services";
  const resumePayment=ar?"متابعة الدفع":"Resume payment";
  const amount=(n:number)=>new Intl.NumberFormat(locale,{style:"currency",currency:"SAR"}).format(n/100);
  const estimate=cart.items.every(i=>i.unitHalalas!==null)?cart.items.reduce((sum,i)=>sum+i.unitHalalas!*i.quantity,0):null;
  async function work(run:()=>Promise<void>){if(operation.current)return;operation.current=true;setBusy(true);setError("");try{if(identity&&navigator.locks){await navigator.locks.request("zuwara.service-checkout."+identity,run);}else await run();}catch{setError(t.CHECKOUT_UNAVAILABLE);}finally{operation.current=false;setBusy(false);}}
  function edit(item:CartItem,quantity:number){if(locked)return;if(!setCartQuantity(item,quantity)){setError(t.storage);return;}setOptions(null);setAddingAddress(false);setEditingAddress(false);setStep("cart");resetTimes();setError("");}
  function resetTimes(){setError("");setSelectedVisit(null);setTime("");setQuote(null);setPicker(false);}
  function settled(value:CartGroup,saved:Recovery){
    setGroup(value);
    const entries=updatePayments(saved.identity,value);
    if(!entries||!completeCart(value.id,saved.lines)){setError(t.storage);return false;}
    clearRecovery(saved.identity);
    setRecovery(null);
    setPayments(entries);
    return true;
  }
  async function openPayment(receipt:string){
    await work(async()=>{
      const result=await resumeCartAction(receipt);
      if(!result.ok){setError(cartError(result.code,locale));return;}
      setGroup(result.value);
      leaveItemsView();
    });
  }
  async function finishPreviousBooking(){
    await work(async()=>{
      if(!identity)return;
      const saved=readRecovery(identity);
      if(!saved?.receipt)return;
      const result=await resumeCartAction(saved.receipt);
      if(!result.ok){setError(cartError(result.code,locale));return;}
      if(settled(result.value,saved)){
        setGroup(null);
        setStep("cart");
      }
    });
  }
  async function prepare(){await work(async()=>{if(!identity)return;const saved=readRecovery(identity);if(saved){setRecovery(saved);return;}const result=await prepareCartAction(lines);if(!result.ok){setError(cartError(result.code,locale));return;}setOptions(result.value);setOptionsKey(key);setProviderId(0);setStep("provider");setAddressId(0);setAddressList(false);setAddingAddress(false);setEditingAddress(false);setResolvedPins({});setDate(todayInRiyadh());resetTimes();});}
  async function preview(){await work(async()=>{if(stale){setError(t.changed);return;}const result=await previewCartAction({lines,providerId,addressId,date,time,notes});if(!result.ok){setError(cartError(result.code,locale));return;}setQuote(result.value);});}
  async function confirm(){await work(async()=>{
    if(!identity||!quote||stale||selectionKey(readCart(localStorage.getItem(CART_KEY)).items)!==key){setError(t.changed);return;}if(quote.expiresAt<Date.now()){setQuote(null);setError(t.EXPIRED_QUOTE);return;}
    const existing=readRecovery(identity);if(existing){setRecovery(existing);return;}
    const saved:Recovery={identity,token:quote.token,lines:cartSelection(lines)};
    if(!saveRecovery(saved)){setError(t.storage);return;}setRecovery(saved);
    const result=await createCartAction(saved.token);
    if(!result.ok){setError(cartError(result.code,locale));if(!result.uncertain){clearRecovery(identity);setRecovery(null);setQuote(null);}return;}
    const next={...saved,receipt:result.value.receipt};saveRecovery(next);setRecovery(next);settled(result.value,next);
  });}
  async function resume(){await work(async()=>{if(!recovery)return;const result=recovery.receipt?await resumeCartAction(recovery.receipt):await createCartAction(recovery.token);if(!result.ok){setError(cartError(result.code,locale));return;}const next={...recovery,receipt:result.value.receipt};saveRecovery(next);setRecovery(next);settled(result.value,next);});}
  async function pay(){await work(async()=>{if(!identity||!group||group.paid)return;const result=await payCartAction(group.receipt);if(!result.ok){setError(cartError(result.code,locale));return;}if(!result.value){setError(t.paymentPending);return;}const paid={...group,paid:true};if(recovery?.receipt===group.receipt){settled(paid,recovery);return;}setGroup(paid);const entries=updatePayments(identity,paid);if(entries)setPayments(entries);else setError(t.storage);});}
  useEffect(()=>{
    if(!ready||!identity||!lines.length||!showCheckout||pendingCheckout||readRecovery(identity))return;
    let active=true;
    Promise.resolve().then(async()=>{
      if(!active)return;setError("");
      try{const result=await prepareCartAction(lines);if(!active)return;if(!result.ok){setError(cartError(result.code,locale));return;}
        setOptions(result.value);setOptionsKey(key);setProviderId(0);setAddressId(0);setAddressList(false);setAddingAddress(false);setEditingAddress(false);setResolvedPins({});setDate(todayInRiyadh());setStep("provider");setSelectedVisit(null);setTime("");setQuote(null);
      }catch{if(active)setError(cartError("CHECKOUT_UNAVAILABLE",locale));}
    });return()=>{active=false;};
  },[ready,identity,lines,key,locale,showCheckout,pendingCheckout]);
  const labels=ar?{selected:"الخدمات المختارة",summary:"ملخص الطلب",unit:"سعر الوحدة",line:"الإجمالي التقديري للخدمة",units:"وحدات",saved:"محفوظة في سلتك"}:{selected:"Your selected services",summary:"Order summary",unit:"Unit price",line:"Estimated line total",units:"units",saved:"Saved in your cart"};
  const login="/login-page?consultantReturn=%2Fcart&bookingFlow=cart";
  const provider=options?.providers.find(p=>p.id===providerId),quoted=quote??selectedVisit,priceLines=quoted?.priceLines??[];
  const selectedAddress=options?.addresses.find(a=>a.id===addressId);
  const pin=selectedAddress?.legacyPin;
  const resolvedPin=resolvedPins[addressId];
  useEffect(()=>{
    if(step!=="details"||!pin||resolvedPin!==undefined)return;
    let active=true;
    lookupCartAddressAction(pin).then(result=>{
      if(active)setResolvedPins(current=>({...current,[addressId]:result.ok&&!result.value[0]?.needsPin?result.value[0]?.label??null:null}));
    }).catch(()=>{if(active)setResolvedPins(current=>({...current,[addressId]:null}));});
    return ()=>{active=false;};
  },[step,pin,resolvedPin,addressId]);
  const lookupPending=!!pin&&resolvedPin===undefined;
  const legacy=!!selectedAddress&&legacyPinLabel(selectedAddress.label);
  const addressLabel=legacy?resolvedPin??(lookupPending?ui.lookingUp:ui.addressNeeded):selectedAddress?.label;
  const needsLocation=selectedAddress?.locationState==="coordinates-missing"||selectedAddress?.locationState==="coordinates-invalid"||(legacy&&!resolvedPin);
  const displayDate=time?new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeZone:"UTC"}).format(new Date(date+"T12:00:00Z")):"";
  const displayTime=time?new Intl.DateTimeFormat(locale,{hour:"numeric",minute:"2-digit",timeZone:"UTC"}).format(new Date(date+"T"+time+":00Z")):"";
  const addressLocked=busy||addressSaving||!!quote;
  function editAddress(existing:boolean,source:"text"|"map"|"current"="text"){resetTimes();setAddressList(false);setAddressSource(source);setEditingAddress(existing);setAddingAddress(true);}
  function chooseProvider(id:number){setProviderId(id);resetTimes();}
  function providerChoices(disabled:boolean){return <fieldset className={styles.choiceList} disabled={disabled}>
    <legend>{u.chooseProvider}</legend>
    {options?.providers.map(p=><label key={p.id} className={styles.choiceRow}>
      <input type="radio" name="cart-provider" checked={p.id===providerId} onChange={()=>chooseProvider(p.id)}/>
      <span className={styles.choiceIcon} aria-hidden="true"><Building2 size={20}/></span><span><strong>{p.name}</strong>{p.rating!==undefined&&<small>{p.rating.toFixed(1)} / 5</small>}</span>
    </label>)}
  </fieldset>;}
  async function refreshWallet(){
    setWalletLoading(true);
    try{const result=await cartWalletBalanceAction();setWallet(result.ok?result.value:null);}
    catch{setWallet(null);}
    finally{setWalletLoading(false);}
  }
  function paymentCard(total?:number){const balance=wallet?.currency==="SAR"?wallet.balanceHalalas:null,short=total!==undefined&&balance!==null&&balance<total;
    return <section className={styles.sectionCard}>
      <div className={styles.sectionHeading}><span className={styles.sectionIcon}><Wallet size={20}/></span><h2>{ui.payment}</h2></div>
      <div className={styles.paymentOption}>
        <span className={styles.paymentIcon}><Wallet size={23}/></span>
        <div><strong>{ui.wallet}</strong><small aria-live="polite">{walletLoading?t.loading:balance===null?ui.balanceError:<>{ui.balance} <bdi>{amount(balance)}</bdi></>}</small></div>
        <CheckCircle2 size={20} aria-hidden="true"/>
      </div>
      {(short||!group)&&<p className={styles.paymentHint}>{short?ui.short:ui.payHint}</p>}
      <div className={styles.walletActions}><Link href="/dashboard/wallet" target="_blank" rel="noopener">{short?ui.topUp:ui.openWallet}</Link><button type="button" disabled={walletLoading||busy} onClick={()=>void refreshWallet()}><RotateCw size={14}/>{ui.refresh}</button></div>
    </section>;
  }
  function leaveItemsView(){
    if(viewItems){
      const url=new URL(window.location.href);
      url.searchParams.delete("view");
      window.history.replaceState(null,"",url);
    }
  }
  function requestCheckoutLocation() {
    const request = locateVisit(navigator.geolocation, window.isSecureContext);
    checkoutLocation.current = request;
    // The address form may not be mounted when the browser answers.
    void request.catch(() => undefined);
  }
  function takeCheckoutLocation() {
    const request = checkoutLocation.current;
    checkoutLocation.current = null;
    return request;
  }
  function startCheckout(){
    requestCheckoutLocation();
    leaveItemsView();
    setGroup(null);
    setOptions(null);
    resetTimes();
    setStep("provider");
    window.scrollTo({top:0,behavior:"smooth"});
  }
  function continueToDetails(){
    if (!checkoutLocation.current) requestCheckoutLocation();
    setStep("details");
    window.scrollTo({top:0,behavior:"smooth"});
  }
  const activeStep=showCart?0:quote?2:1;
  const steps=[{label:u.selection,icon:ShoppingCart},{label:u.details,icon:CalendarDays},{label:u.review,icon:ClipboardCheck}];
  const visitSummary=<aside className={styles.panel+" "+styles.orderPanel} aria-labelledby="visit-summary-title">
    <div className={styles.orderHeading}><HeartPulse size={19} aria-hidden="true"/><h2 id="visit-summary-title">{u.visitSummary}</h2></div>
    <div className={styles.orderBody}>
      <div className={styles.totalBox}>
        <span>{quoted?b.total:t.estimate}</span>
        <strong>{quoted?amount(quoted.amountHalalas):estimate===null?"—":amount(estimate)}</strong>
        <p>{u.priceHint}</p>
      </div>
      <dl className={styles.summaryRows}>
        {!showProvider&&<div><BriefcaseMedical size={16} aria-hidden="true"/><dt>{u.included}</dt><dd>{cart.items.map(item=>ar?item.nameAr||item.name:item.name).join(", ")}</dd></div>}
        {provider&&<div><Building2 size={16} aria-hidden="true"/><dt>{u.selected}</dt><dd>{provider.name}</dd></div>}
        {!showProvider&&!addingAddress&&addressLabel&&<div><MapPin size={16} aria-hidden="true"/><dt>{b.address}</dt><dd>{addressLabel}</dd></div>}
        {!showProvider&&time&&<div><Clock3 size={16} aria-hidden="true"/><dt>{b.dateSlot}</dt><dd>{displayDate} · {displayTime}</dd></div>}
      </dl>
      <p className={styles.summaryFooter}>{t.oneVisit}</p>
    </div>
  </aside>;
  if(!ready)return <div className={styles.page}><p role="status">{t.loading}</p></div>;
  return <div className={styles.page+(showDetails?" "+styles.checkoutPage:"")}><div className="container">
    {showProvider&&<button type="button" className={styles.checkoutBack} disabled={busy} onClick={()=>{setStep("cart");resetTimes();window.scrollTo({top:0,behavior:"smooth"});}}>
      <ArrowLeft size={15} aria-hidden="true"/>{backToCart}
    </button>}
    {(showCart||showCheckout)&&<header className={styles.hero}><div><h1>{showCheckout?b.book:t.cart}</h1><p>{showCheckout?t.oneVisit:u.intro}</p></div><div className={styles.heroArt} aria-hidden="true">{showCheckout?<HeartPulse/>:<ShoppingCart/>}</div></header>}
    {!!cart.items.length&&!pendingCheckout&&(showCart||showCheckout)&&<ol className={styles.progress} aria-label={b.book}>{steps.map(({label,icon:Icon},index)=><li key={label} aria-current={activeStep===index?"step":undefined} data-complete={index<activeStep||undefined}><span aria-hidden="true">{index<activeStep?<CircleCheck size={17}/>:<Icon size={17}/>}</span>{label}</li>)}</ol>}
    {!showReceipt&&error&&<div className={styles.alert} role="alert">{error}</div>}
    {showRecovery&&<section className={styles.panel+" "+styles.receiptPanel}><div className={styles.receiptHeader}><span className={styles.sectionIcon}><ClipboardCheck size={23}/></span><div><h1>{t.resume}</h1><p className={styles.note}>{t.resumeNote}</p></div></div><div className={styles.receiptActions}><Link href={CART_ITEMS_PATH} className={styles.secondary}><ArrowLeft size={16} aria-hidden="true"/>{backToCart}</Link><button type="button" className={styles.primary} disabled={busy} onClick={()=>void resume()}>{busy?t.loading:t.resume}<ArrowRight size={17}/></button><Link href="/dashboard/home-visits" className={styles.secondary}>{t.history}</Link></div></section>}
    {group&&showReceipt&&<section className={styles.paymentReceipt} aria-labelledby="cart-receipt-title" data-paid={group.paid||undefined}>
      <header className={styles.paymentReceiptHeader}>
        <span className={styles.paymentReceiptIcon} aria-hidden="true">{group.paid?<CircleCheck size={30}/>:<CalendarDays size={28}/>}</span>
        <div>
          {!group.paid&&<span className={styles.paymentReceiptStatus}>{ar?"بانتظار الدفع":"Awaiting payment"}</span>}
          <h1 id="cart-receipt-title">{group.paid?t.paid:(ar?"تم حجز زيارتك":"Your visit is booked")}</h1>
        </div>
      </header>
      <div className={styles.paymentReceiptGrid}>
        <dl className={styles.paymentReceiptSummary}>
          <div className={styles.paymentReceiptTotal}>
            <dt>{group.paid?(ar?"المبلغ المدفوع":"Amount paid"):(ar?"المبلغ المستحق":"Amount due")}</dt>
            <dd><bdi>{amount(group.amountHalalas)}</bdi></dd>
          </div>
          <div className={styles.paymentReceiptRef}>
            <dt>{t.reference}</dt>
            <dd><bdi>{group.id}</bdi></dd>
          </div>
        </dl>
        <div className={styles.paymentReceiptMain}>
          {!group.paid&&paymentCard(group.amountHalalas)}
          {error&&<div className={styles.alert} role="alert">{error}</div>}
          <div className={styles.paymentReceiptActions}>
            {!group.paid&&<button type="button" className={styles.primary} disabled={busy} onClick={()=>void pay()}>
              <Wallet size={17} aria-hidden="true"/>{busy?t.loading:(ar?"الدفع من المحفظة":"Pay from wallet")}
            </button>}
            <Link href={CART_ITEMS_PATH} className={styles.secondary}><ArrowLeft size={16} className={styles.paymentReceiptArrow} aria-hidden="true"/>{backToCart}</Link>
            <Link href="/home-services" className={styles.secondary}><LayoutGrid size={16} aria-hidden="true"/>{browseMore}</Link>
            <Link href="/dashboard/home-visits" className={group.paid?styles.primary:styles.secondary}>
              {t.history}<ArrowRight size={16} className={styles.paymentReceiptArrow} aria-hidden="true"/>
            </Link>
          </div>
        </div>
      </div>
    </section>}
    {showCart&&pendingCheckout&&<section className={styles.cartRecovery} aria-labelledby="cart-recovery-title">
      <div className={styles.cartRecoveryMessage}>
        <span className={styles.cartRecoveryIcon}><Clock3 size={20} aria-hidden="true"/></span>
        <div><h2 id="cart-recovery-title">{ar?"لديك حجز قيد المتابعة":"You have a checkout in progress"}</h2><p>{recovery?.receipt?(ar?"يمكنك الدفع لاحقاً ومتابعة حجز خدمات أخرى.":"You can pay later and book more services."):(ar?"استعد حجزك الحالي قبل بدء حجز جديد.":"Recover your existing booking before starting a new checkout.")}</p></div>
      </div>
      {recovery?.receipt?<button type="button" className={styles.primary} disabled={busy} onClick={()=>void finishPreviousBooking()}>{ar?"الدفع لاحقاً ومتابعة التسوق":"Pay later and keep shopping"}<ArrowRight size={16}/></button>:<Link href="/cart" className={styles.secondary}>{t.resume}<ArrowRight size={16} aria-hidden="true"/></Link>}
    </section>}
    {showCart&&!pendingCheckout&&payments.map(payment=><section key={payment.id} className={styles.cartRecovery} aria-label={ar?"حجز بانتظار الدفع":"Booking awaiting payment"}>
      <div className={styles.cartRecoveryMessage}>
        <span className={styles.cartRecoveryIcon}><Clock3 size={20} aria-hidden="true"/></span>
        <div><h2>{ar?"حجز بانتظار الدفع":"Booking awaiting payment"}</h2><p>{amount(payment.amountHalalas)} · <bdi>{payment.id}</bdi></p></div>
      </div>
      <button type="button" className={styles.secondary} disabled={busy} onClick={()=>void openPayment(payment.receipt)}>{resumePayment}<ArrowRight size={16} aria-hidden="true"/></button>
    </section>)}
    {!cart.items.length&&showCart&&<div className={styles.empty}><ShoppingCart size={38}/><h2>{t.empty}</h2><p>{t.emptyText}</p><Link href="/home-services" className={styles.primary}>{t.browse}</Link></div>}
    {!!cart.items.length&&showCart&&<>
      <div className={styles.layout}><section className={styles.selection}><div className={styles.selectionHeading}><h2>{labels.selected}</h2><span className={styles.serviceCount}>{cart.items.length}</span></div><div className={styles.items}>{cart.items.map(item=><article className={styles.item} key={itemKey(item)}><div className={styles.itemInfo}><span className={styles.itemIcon} aria-hidden="true"><BriefcaseMedical size={23}/></span><div className={styles.itemText}><h2>{ar?item.nameAr||item.name:item.name}</h2><p className={styles.unitPrice}>{item.unitHalalas===null?t.unknownPrice:amount(item.unitHalalas)}</p></div></div><div className={styles.itemActions}><div className={styles.quantity}><button type="button" disabled={locked} onClick={()=>edit(item,item.quantity-1)} aria-label={t.quantity+" -1"}><Minus size={14}/></button><output>{item.quantity}</output><button type="button" disabled={locked||item.quantity>=QUANTITY_LIMIT} onClick={()=>edit(item,item.quantity+1)} aria-label={t.quantity+" +1"}><Plus size={14}/></button></div><button type="button" disabled={locked} onClick={()=>edit(item,0)} className={styles.remove} aria-label={t.remove+": "+item.name}><Trash2 size={16}/></button></div><div className={styles.itemFooter}><span>{labels.line}</span><strong>{item.unitHalalas===null?t.unknownPrice:amount(item.unitHalalas*item.quantity)}</strong></div></article>)}</div>
</section>
      <aside className={styles.panel+" "+styles.orderPanel}><div className={styles.orderHeading}><ShoppingCart size={19}/><h2>{labels.summary}</h2></div><div className={styles.orderBody}><div className={styles.totalBox}><span>{t.estimate}</span><strong>{estimate===null?"\u2014":amount(estimate)}</strong><p>{t.estimateNote}</p></div><p className={styles.orderNote}><MapPin size={16}/>{t.oneVisit}</p>{!identity?<Link href={login} className={styles.primary}><LockKeyhole size={15}/>{t.signIn}</Link>:!pendingCheckout?<button type="button" className={styles.primary} disabled={busy} onClick={startCheckout}>{ar?"المتابعة إلى الحجز":"Proceed to checkout"}<ArrowRight size={17}/></button>:null}<Link href="/home-services" className={styles.browseButton}><span className={styles.browseIcon}><LayoutGrid size={16} aria-hidden="true"/></span>{t.browse}<ArrowRight size={16} className={styles.browseArrow} aria-hidden="true"/></Link></div></aside></div>

    </>}
    {showProvider&&<div className={styles.bookingLayout}>
      <section className={styles.providerSection}><div className={styles.providerHeading}><div className={styles.sectionHeading}><span className={styles.sectionIcon}><Building2 size={21}/></span><div><h2>{b.providers}</h2><p>{u.providerHint}</p></div></div>{options&&<span className={styles.providerMatch}>{options.providers.length} {options.providers.length===1?u.providerSingle:u.providerCount}</span>}</div>{(busy||(!options&&!error))&&<p role="status" className={styles.note}>{b.loadingProviders}</p>}{error&&!options&&!busy&&<button type="button" className={styles.secondary} onClick={()=>void prepare()}>{b.retry}</button>}{options&&!options.providers.length&&!busy&&<p className={styles.alert}>{t.noProviders}</p>}{options&&!stale&&!!options.providers.length&&providerChoices(busy)}<button type="button" className={styles.primary+" "+styles.continueButton} disabled={busy||stale||!providerId||!options} onClick={continueToDetails}>{b.continue}<ArrowRight size={17}/></button></section>
      {visitSummary}
    </div>}
    {options&&!stale&&showDetails&&<section className={styles.bookingDetails}>
      <button type="button" className={styles.secondary} disabled={busy||addressSaving||!!quote} onClick={()=>{setStep("provider");resetTimes();}}><ArrowLeft size={15}/>{b.back}</button><div className={styles.bookingLayout}><div className={styles.bookingMain}>
      <section className={styles.sectionCard}><div className={styles.sectionHeading}><span className={styles.sectionIcon}><BriefcaseMedical size={21}/></span><div><h2>{b.services}</h2><p>{u.selectionHint}</p></div></div><div className={styles.visitServices}>{cart.items.map(item=><article key={itemKey(item)}><div><h3>{ar?item.nameAr||item.name:item.name}</h3><p>{b.quantity}: {item.quantity}</p></div><BriefcaseMedical size={38}/></article>)}</div>{selectedVisit&&<p className={styles.note}>{b.duration}: {selectedVisit.minutes} {b.minutes}</p>}</section>
      <details className={styles.providerDisclosure}><summary><Building2 size={17}/><strong>{provider?.name}</strong><span>{b.change}</span><ChevronDown size={16} aria-hidden="true"/></summary>{providerChoices(addressLocked)}</details>
      <section id="visit-address" className={styles.sectionCard+" "+styles.visitAddressCard}>
        <div className={styles.visitAddressHeader}>
          <div className={styles.sectionHeading}>
            <span className={styles.sectionIcon}><MapPin size={20} aria-hidden="true"/></span>
            <div><h2>{b.address}</h2><p>{ar?"اختر المكان الذي سيزوره فريق الرعاية.":"Choose where your care team should visit."}</p></div>
          </div>
          {addingAddress&&options.addresses.length>0&&<button type="button" className={styles.addressEditorClose}
            disabled={addressLocked} onClick={()=>{setAddingAddress(false);setEditingAddress(false);setAddressSource("text");}}>
            <X size={16} aria-hidden="true"/>{b.close}
          </button>}
        </div>
        {selectedAddress&&!addingAddress&&<div className={styles.activeAddress}>
          <span className={styles.paymentIcon}><MapPin size={21}/></span>
          <strong aria-live="polite">{addressLabel}</strong>
          <button type="button" className={styles.iconAction} disabled={addressLocked||addingAddress} title={needsLocation?ui.locate:ui.changeAddress} aria-label={needsLocation?ui.locate:ui.changeAddress} onClick={()=>editAddress(true)}><Pencil size={18}/></button>
        </div>}
        {(!options.addresses.length||addingAddress)?<>
          <VisitAddressForm key={(editingAddress?addressId:"new")+":"+addressSource} locale={locale} mapboxToken={mapboxToken} initialMode={addressSource} takeInitialLocation={!options.addresses.length ? takeCheckoutLocation : undefined} editing={editingAddress&&selectedAddress?{...selectedAddress,label:resolvedPin??selectedAddress.label}:undefined} disabled={busy||!!quote} onBusyChange={setAddressSaving} onSaved={address=>{
            setOptions(current=>current?{...current,addresses:current.addresses.some(a=>a.id===address.id)?current.addresses.map(a=>a.id===address.id?address:a):[address,...current.addresses]}:current);
            setAddressId(address.id);setAddingAddress(false);setEditingAddress(false);setAddressSource("text");resetTimes();
          }}/>
        </>:<>
          <div className={styles.addressLinks+" "+styles.locationActions}>
            <button type="button" disabled={addressLocked} onClick={()=>editAddress(false,"map")}><MapPin size={16}/>{b.map}</button>
            <button type="button" disabled={addressLocked} onClick={()=>editAddress(false,"current")}><Navigation size={16}/>{b.location}</button>
          </div>
          <div className={styles.addressLinks}>
            <button type="button" disabled={addressLocked} aria-expanded={addressList} aria-controls="saved-visit-addresses" onClick={()=>setAddressList(!addressList)}>{selectedAddress?ui.switchAddress:(ar?"اختر عنواناً محفوظاً":"Choose a saved address")}</button>
            <button type="button" disabled={addressLocked} onClick={()=>editAddress(false)}>{b.addAddress}</button>
          </div>
          {addressList&&<fieldset id="saved-visit-addresses" className={styles.choiceList} disabled={addressLocked}>
            <legend>{b.savedAddress}</legend>
            {options.addresses.map(a=><label key={a.id} className={styles.choiceRow}>
              <input type="radio" name="cart-address" checked={a.id===addressId} onChange={()=>{setAddressId(a.id);setAddressList(false);resetTimes();}}/>
              <MapPin size={18}/><span><strong>{legacyPinLabel(a.label)?resolvedPins[a.id]??ui.addressNeeded+" #"+a.id:a.label}</strong></span>
            </label>)}
          </fieldset>}
        </>}
      </section>
      <section className={styles.sectionCard}><div className={styles.sectionHeading}><span className={styles.sectionIcon}><FileText size={21}/></span><h2>{b.notes}</h2><span className={styles.optional}>{u.optional}</span></div><label className={styles.field}><textarea aria-label={b.notes} disabled={busy||!!quote} maxLength={2000} value={notes} placeholder={b.notesPlaceholder} onChange={e=>setNotes(e.target.value)}/></label></section>
      <section className={styles.sectionCard}><div className={styles.sectionHeading}><span className={styles.sectionIcon}><CalendarDays size={21}/></span><div><h2>{b.dateSlot}</h2><p>{u.scheduleHint}</p></div></div><button type="button" className={styles.dateTimeButton} disabled={busy||addressSaving||addingAddress||!!quote||!addressId||needsLocation} onClick={()=>setPicker(true)}><span>{time?<><span>{b.date} <strong>{displayDate}</strong></span><span>{ui.time} <strong>{displayTime}</strong></span></>:b.chooseDateTime}</span>{time?<Pencil size={18} aria-label={ui.editTime}/>:<CalendarDays size={20}/>}</button><p className={styles.note}>{!addressId?b.addressFirst:needsLocation?ui.addressLocation:selectedVisit?schedulingCopy(locale).timezone+": "+selectedVisit.timezone:schedulingCopy(locale).timezonePending}</p></section>
      {quoted&&<section className={styles.sectionCard}><div className={styles.sectionHeading}><span className={styles.sectionIcon}><FileText size={21}/></span><h2>{b.prices}</h2></div><dl className={styles.priceDetails}>{priceLines.map((line,index)=><div key={index}><dt>{line.name} &times; {line.quantity}</dt><dd>{amount(line.subtotalHalalas)}</dd></div>)}{!!priceLines.length&&<><div><dt>{b.subtotal}</dt><dd>{amount(priceLines.reduce((sum,line)=>sum+line.subtotalHalalas,0))}</dd></div><div><dt>{b.tax}</dt><dd>{amount(priceLines.reduce((sum,line)=>sum+line.taxHalalas,0))}</dd></div></>}<div><dt>{b.total}</dt><dd>{amount(quoted.amountHalalas)}</dd></div></dl></section>}
      {paymentCard(quoted?.amountHalalas)}
      <div className={styles.checkoutActions}>
        <div className={styles.actionTotal}><span>{quoted?b.total:t.estimate}</span><strong>{quoted?amount(quoted.amountHalalas):estimate===null?"—":amount(estimate)}</strong></div>
        <button type="button" className={styles.primary} disabled={busy||addressSaving||addingAddress||!!quote||!time||!selectedVisit} onClick={()=>void preview()}>{busy?t.loading:b.review}<ArrowRight size={18}/></button>
      </div>
</div>{visitSummary}</div>
    </section>}
    {showReview&&quote&&<dialog ref={reviewDialog} className={styles.reviewDialog} aria-labelledby="cart-review-title"
      onCancel={event=>{event.preventDefault();if(!busy)setQuote(null);}}>
      <header className={styles.reviewHeader}>
        <span className={styles.reviewIcon}><ClipboardCheck size={24} aria-hidden="true"/></span>
        <div><h2 id="cart-review-title">{b.review}</h2><p>{ar?"راجع تفاصيل زيارتك قبل التأكيد.":"Check your visit details before confirming."}</p></div>
        <button type="button" className={styles.reviewClose} disabled={busy} aria-label={b.close} onClick={()=>setQuote(null)}><X size={20} aria-hidden="true"/></button>
      </header>
      <div className={styles.reviewBody}>
        {error&&<p className={styles.alert} role="alert">{error}</p>}
        <dl className={styles.reviewFacts}>
          <div><dt><Building2 size={16} aria-hidden="true"/>{u.selected}</dt><dd>{provider?.name}</dd></div>
          <div><dt><CalendarDays size={16} aria-hidden="true"/>{b.dateSlot}</dt><dd>{displayDate} · {displayTime}{selectedVisit&&<small>{selectedVisit.timezone}</small>}</dd></div>
          <div><dt><MapPin size={16} aria-hidden="true"/>{b.address}</dt><dd>{addressLabel}</dd></div>
          {notes.trim()&&<div><dt><FileText size={16} aria-hidden="true"/>{b.notes}</dt><dd>{notes.trim()}</dd></div>}
        </dl>
        <section className={styles.reviewPrices} aria-labelledby="cart-review-prices">
          <h3 id="cart-review-prices">{b.prices}</h3>
          <dl className={styles.priceDetails}>
            {priceLines.map((line,index)=><div key={index}><dt>{line.name} &times; {line.quantity}</dt><dd>{amount(line.subtotalHalalas)}</dd></div>)}
            {!priceLines.length&&cart.items.map(item=><div key={itemKey(item)}><dt>{ar?item.nameAr||item.name:item.name} &times; {item.quantity}</dt></div>)}
            {!!priceLines.length&&<>
              <div><dt>{b.subtotal}</dt><dd>{amount(priceLines.reduce((sum,line)=>sum+line.subtotalHalalas,0))}</dd></div>
              <div><dt>{b.tax}</dt><dd>{amount(priceLines.reduce((sum,line)=>sum+line.taxHalalas,0))}</dd></div>
            </>}
            <div><dt>{b.total}</dt><dd><bdi>{amount(quote.amountHalalas)}</bdi></dd></div>
          </dl>
        </section>
        <p className={styles.reviewPayment}><Wallet size={18} aria-hidden="true"/><span><strong>{ui.wallet}</strong><small>{ui.payHint}</small></span></p>
      </div>
      <footer className={styles.reviewFooter}>
        <button type="button" className={styles.secondary} disabled={busy} onClick={()=>setQuote(null)}>{b.change}</button>
        <button type="button" className={styles.primary} disabled={busy} onClick={()=>void confirm()}>{busy?t.loading:b.confirm}<ArrowRight size={18} aria-hidden="true"/></button>
      </footer>
    </dialog>}
    {picker&&showDetails&&!!providerId&&!!addressId&&<BookingTimePicker locale={locale} lines={lines} providerId={providerId} addressId={addressId} initialDate={date} initialTime={time} onEditAddress={()=>{editAddress(true);document.getElementById("visit-address")?.scrollIntoView({block:"center"});}} onClose={()=>setPicker(false)} onSelect={(nextDate,nextTime,value)=>{setDate(nextDate);setTime(nextTime);setSelectedVisit(value);setQuote(null);setPicker(false);}}/>}
  </div></div>;
}

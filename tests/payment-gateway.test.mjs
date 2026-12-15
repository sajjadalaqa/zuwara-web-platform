import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
const dependency = createRequire(import.meta.url);
function load(path, mocks = {}) {
  mocks = {"./v2":{ZuwaraV2Error:class extends Error{constructor(status,code){super(code);this.status=status;this.code=code;}}},...mocks};
  const source = fs.readFileSync(new URL("../" + path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } });
  const exports = {};
  new Function("require", "exports", outputText)(name => name in mocks ? mocks[name] : dependency(name), exports);
  return exports;
}
const helpers = load("src/lib/payments/myfatoorah.ts");
const row = (status = "pending", gateway = "myfatoorah") => ({checkout_id:"12345678-1234-4123-8123-123456789abc",appointment_id:102,status,paid:status === "paid",amount:"115.00",currency:"SAR",gateway,session_id:null,checkout_url:null});

test("V3 callback references support direct IDs and redirect URLs without trusting paymentCompleted", () => {
  assert.equal(helpers.myFatoorahPaymentId({paymentId:"payment-1",sessionId:"session-1"},"session-1"),"payment-1");
  assert.equal(helpers.myFatoorahPaymentId({paymentCompleted:true,redirectionUrl:"https://sa.myfatoorah.com/En/SAU/PayInvoice/Result?paymentId=payment-2"}),"payment-2");
  assert.equal(helpers.myFatoorahPaymentId({redirectionUrl:"https://portal.sa.myfatoorah.com/result?paymentId=payment-3"}),"payment-3");
  assert.equal(helpers.myFatoorahPaymentId({paymentCompleted:true,isSuccess:true}),undefined);
  assert.equal(helpers.myFatoorahPaymentId({paymentId:"other-payment",sessionId:"other-session"},"session-1"),undefined);
  for (const url of ["javascript:alert(1)","https://sa.myfatoorah.com.evil.test/?paymentId=1","https://user@sa.myfatoorah.com/?paymentId=1","http://sa.myfatoorah.com/?paymentId=1"]) {
    assert.equal(helpers.myFatoorahPaymentId({redirectionUrl:url}),undefined);
  }
});

test("payable state excludes expired, verifying, review and terminal checkouts", () => {
  assert.equal(helpers.checkoutCanPay(row()),true);
  for (const status of ["creating","verifying","review_required","failed","expired","superseded","paid","refunded"]) assert.equal(helpers.checkoutCanPay(row(status)),false);
  assert.equal(helpers.checkoutCanPay({...row(),expires_at:"2000-01-01T00:00:00Z"}),false);
  assert.equal(helpers.checkoutCanPay({...row(),expires_at:"bad-date"}),false);
});

test("server session action blocks another charge for nonpayable or hosted checkouts", async () => {
  for (const checkout of [row("paid"),row("verifying"),row("review_required"),row("expired"),row("pending","tamara"),{...row(),expires_at:"2000-01-01T00:00:00Z"}]) {
    const calls=[];
    const api=load("src/lib/api/zuwara/checkouts.ts",{"server-only":{},"@/lib/auth/session":{patientApi:async(path)=>{calls.push(path);return{data:checkout};}}});
    await assert.rejects(api.checkoutSession(checkout.checkout_id));
    assert.equal(calls.length,1);
    assert.ok(!calls[0].endsWith("/session"));
  }
});

function paymentUI(initial, ar = false, savedReference) {
  let cursor=0;
  const state=[],effects=[];
  const hooks={...React,useState(initial){const i=cursor++;if(!(i in state))state[i]=typeof initial==="function"?initial():initial;return[state[i],value=>{state[i]=typeof value==="function"?value(state[i]):value;}];},useRef(initial){const i=cursor++;if(!(i in state))state[i]={current:initial};return state[i];},useEffect(fn){effects.push(fn);}};
  const storage=new Map(savedReference?[["zuwara-payment:"+initial.checkout_id,savedReference]]:[]);
  const calls=[],sdk=[];
  globalThis.sessionStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)};
  globalThis.window={myfatoorah:{init:config=>sdk.push(config)}};
  function Script(){return null;}
  const actions={paymentSessionAction:async id=>{calls.push({kind:"session",id});return{ok:true,session:{sessionId:"session-1"}};},verifyPaymentAction:async(id,paymentId)=>{calls.push({kind:"verify",id,paymentId});return{ok:true,checkout:{...initial,status:"paid",paid:true}};},paymentStatusAction:async()=>initial};
  const Component=load("src/app/[locale]/dashboard/checkouts/[id]/Payment.tsx",{
    react:hooks,"next/script":{__esModule:true,default:Script},"next-intl":{useLocale:()=>ar?"ar":"en"},
    "@/i18n/use-ui-text":{useUiText:()=>value=>value},"@/i18n/navigation":{useRouter:()=>({refresh(){}})},
    "@/lib/payments/myfatoorah":helpers,"./actions":actions,"./checkout.module.css":{},
  }).default;
  const render=()=>{cursor=0;return Component({initial,scriptUrl:"https://sa.myfatoorah.com/sessions/v1/session.js",hostedUrl:initial.gateway==="tamara"?"https://checkout.tamara.co/example":null});};
  function find(tree,predicate){if(!tree||typeof tree!=="object")return null;if(predicate(tree))return tree;for(const child of React.Children.toArray(tree.props?.children)){const found=find(child,predicate);if(found)return found;}return null;}
  return {render,find,Script,calls,sdk,effects,storage};
}

test("checkout UI hides new-payment controls in terminal/review states in English and Arabic", () => {
  for(const ar of [false,true])for(const status of ["expired","verifying","review_required","paid"]){
    const h=paymentUI(row(status),ar);const html=renderToStaticMarkup(h.render());
    assert.ok(!html.includes("Open secure payment"));assert.ok(!html.includes("فتح الدفع الآمن"));assert.ok(!html.includes("Continue payment"));
    if(status === "paid") assert.ok(html.includes(ar?"عرض الموعد":"View appointment")); else assert.ok(html.includes(ar?"التحقق من حالة الدفع":"Check payment status"));
  }
  const h=paymentUI(row("pending","tamara"));
  assert.ok(renderToStaticMarkup(h.render()).includes("Pay securely"));
});

test("interactive MyFatoorah UI verifies redirect callback server-side before showing paid", async () => {
  const h=paymentUI(row());let tree=h.render();
  const open=h.find(tree,item=>item.type==="button"&&item.props["data-action"]==="pay");
  await open.props.onClick();tree=h.render();
  h.find(tree,item=>item.type===h.Script).props.onReady();
  assert.equal(h.sdk[0].sessionId,"session-1");
  h.sdk[0].callback({sessionId:"session-1",paymentCompleted:true,redirectionUrl:"https://sa.myfatoorah.com/result?paymentId=paid-123"});
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(h.calls.find(call=>call.kind==="verify"),{kind:"verify",id:row().checkout_id,paymentId:"paid-123"});
  assert.ok(renderToStaticMarkup(h.render()).includes("Payment confirmed"));
  assert.equal(h.storage.size,0);
});

test("refresh recovery retains the same payment reference instead of collecting again", async () => {
  const h=paymentUI(row(),false,"original-payment");let tree=h.render();h.effects.forEach(fn=>fn());
  const verify=h.find(tree,item=>item.type==="button"&&item.props["data-action"]==="check-status");
  await verify.props.onClick();
  assert.equal(h.calls[0].paymentId,"original-payment");
  assert.ok(!h.calls.some(call=>call.kind==="session"));
});

test("normal booking recovery retains the original encrypted intent across reload and isolates patients", () => {
  const recovery=load("src/lib/payments/booking-recovery.ts"), values=new Map();
  const storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
  const key=recovery.bookingRecoveryKey("patient-a",192),other=recovery.bookingRecoveryKey("patient-b",192);
  const quote={token:"encrypted-original-intent",payableHalalas:300,currency:"SAR"};
  recovery.retainBookingRecovery(storage,key,quote);
  assert.deepEqual(recovery.readBookingRecovery(storage,key),quote);
  assert.equal(recovery.readBookingRecovery(storage,other),null);
  recovery.retainBookingRecovery(storage,key,quote);
  assert.throws(()=>recovery.retainBookingRecovery(storage,key,{...quote,token:"second-intent"}));
  assert.equal(recovery.readBookingRecovery(storage,key).token,quote.token);
});

test("wallet and booking display text hides gateway branding without changing the underlying value", () => {
  const display=load("src/lib/payments/display.ts");
  const raw="Wallet recharge via MyFatoorah / Tamara";
  for (const locale of ["ar","en"]) {
    const text=display.customerPaymentText(raw,locale);
    assert.doesNotMatch(text,/myfatoorah|tamara|تمارا/i);
    assert.ok(text.includes(locale==="ar"?"دفع إلكتروني":"Digital payment"));
  }
  assert.equal(raw,"Wallet recharge via MyFatoorah / Tamara");
  assert.equal(display.customerPaymentText(null,"en"),"");
});

test("existing unpaid wallet payment uses its saved booking and verifies the server response", async () => {
  const calls=[];
  const api=load("src/lib/api/zuwara/checkouts.ts",{"server-only":{},"@/lib/auth/session":{patientApi:async(path,options)=>{calls.push({path,options});return{data:{appointment:{id:123,status:{code:0}},requires_payment:false,replayed:false}};}}});
  await api.payAppointmentWallet("123");
  assert.deepEqual(calls,[{path:"/appointments/123/pay-wallet",options:{method:"POST",body:{}}}]);
  await assert.rejects(api.payAppointmentWallet("../123"));
  const bad=load("src/lib/api/zuwara/checkouts.ts",{"server-only":{},"@/lib/auth/session":{patientApi:async()=>({data:{appointment:{id:123,status:{code:7}},requires_payment:true}})}});
  await assert.rejects(bad.payAppointmentWallet("123"));
});

test("existing appointment form offers wallet only for normal unpaid bookings", async () => {
  for(const kind of ["normal","therapy"]) {
    const ui=load("src/app/[locale]/dashboard/appointments/[id]/pay/page.tsx",{
      "next/navigation":{redirect(){throw Error("redirect");},unstable_rethrow(){}},"next-intl/server":{getLocale:async()=>"en"},
      "@/lib/api/zuwara/checkouts":{readPaymentOptions:async()=>({appointment_id:123,can_switch_method:false,has_invoice:false,checkout:null})},"@/lib/api/zuwara/v2":{ZuwaraV2Error:class extends Error{}},
      "@/lib/api/zuwara/appointments":{loadAppointment:async()=>({kind,status:{code:7},appointment_number:"APT-123",amount:{payable_halalas:300}}),isTherapyAppointment:row=>row.kind==="therapy"},
      "@/lib/auth/session":{requireSession:async()=>({})},"./payment.module.css":{},"./PaymentSubmit":{__esModule:true,default:()=>React.createElement("button",null,"Continue to payment")},
    });
    const html=renderToStaticMarkup(await ui.default({params:Promise.resolve({id:"123",locale:"en"}),searchParams:Promise.resolve({})}));
    assert.equal(html.includes('value="wallet"'),kind==="normal");
    assert.ok(html.includes('value="myfatoorah"'));
    assert.ok(!html.includes('>MyFatoorah<'));
  }
});

test("real sandbox callback shape accepts only the matching trusted merchant return", () => {
  const checkout="12345678-1234-4123-8123-123456789abc";
  const callback={sessionId:"KWT-sandbox-session",paymentCompleted:true,isSuccess:true,redirectionUrl:"https://dashboard.zuwara.sa/api/booking-payments/"+checkout+"/return?paymentId=07077490335402613172&Id=07077490335402613172"};
  assert.equal(helpers.myFatoorahPaymentId(callback,"KWT-sandbox-session",checkout),"07077490335402613172");
  assert.equal(helpers.myFatoorahPaymentId(callback,"wrong-session",checkout),undefined);
  assert.equal(helpers.myFatoorahPaymentId(callback,"KWT-sandbox-session","22345678-1234-4123-8123-123456789abc"),undefined);
  assert.equal(helpers.myFatoorahPaymentId(callback,"KWT-sandbox-session"),undefined);
  for(const url of [callback.redirectionUrl.replace("dashboard.zuwara.sa","dashboard.zuwara.sa.evil.test"),callback.redirectionUrl.replace("/return?","/other?"),callback.redirectionUrl.replace("https:","http:")]) {
    assert.equal(helpers.myFatoorahPaymentId({...callback,redirectionUrl:url},"KWT-sandbox-session",checkout),undefined);
  }
});

test("checkout component forwards the observed merchant-return payment reference to server verification", async () => {
  const h=paymentUI(row());let tree=h.render();
  await h.find(tree,item=>item.type==="button"&&item.props["data-action"]==="pay").props.onClick();
  tree=h.render();h.find(tree,item=>item.type===h.Script).props.onReady();
  h.sdk[0].callback({sessionId:"session-1",paymentCompleted:true,isSuccess:true,redirectionUrl:"https://dashboard.zuwara.sa/api/booking-payments/"+row().checkout_id+"/return?paymentId=sandbox-merchant-return"});
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(h.calls.find(call=>call.kind==="verify"),{kind:"verify",id:row().checkout_id,paymentId:"sandbox-merchant-return"});
  assert.ok(renderToStaticMarkup(h.render()).includes("Payment confirmed"));
});

test("a preselected payment method is preserved without asking the patient to select again", async () => {
  const ui=load("src/app/[locale]/dashboard/appointments/[id]/pay/page.tsx",{
    "next/navigation":{redirect(){throw Error("redirect");},unstable_rethrow(){}},"next-intl/server":{getLocale:async()=>"en"},
    "@/lib/api/zuwara/checkouts":{readPaymentOptions:async()=>({appointment_id:123,can_switch_method:false,has_invoice:false,checkout:null})},"@/lib/api/zuwara/v2":{ZuwaraV2Error:class extends Error{}},
    "@/lib/api/zuwara/appointments":{loadAppointment:async()=>({kind:"normal",status:{code:7},appointment_number:"APT-123",amount:{payable_halalas:300}}),isTherapyAppointment:()=>false},
    "@/lib/auth/session":{requireSession:async()=>({})},"./payment.module.css":{},"./PaymentSubmit":{__esModule:true,default:()=>React.createElement("button",null,"Continue to payment")},
  });
  for(const method of ["myfatoorah","tamara"]) {
    const html=renderToStaticMarkup(await ui.default({params:Promise.resolve({id:"123",locale:"en"}),searchParams:Promise.resolve({method})}));
    assert.ok(html.includes('name="method" value="'+method+'"'));
    assert.ok(html.includes('Selected payment method'));
    assert.ok(html.includes('APT-123'));
    assert.ok(!html.includes('<select'));
    assert.ok(!html.includes('type="radio"'));
  }
});

test("fresh checkout has one prominent payment action and collapsed recovery in both languages",()=>{
  for(const ar of [false,true]) {
    const h=paymentUI(row(),ar),tree=h.render();
    assert.ok(h.find(tree,n=>n.type==="button"&&n.props["data-action"]==="pay"));
    const recovery=h.find(tree,n=>n.type==="details");assert.ok(recovery);assert.equal(recovery.props.open,undefined);
    const html=renderToStaticMarkup(tree);
    assert.ok(html.includes(ar?"الدفع بأمان":"Pay securely"));
    assert.ok(!html.includes('Refresh status'));assert.ok(!html.includes('Verify payment'));
  }
});
test("opening the card form removes the extra primary button and keeps the same session",async()=>{
  const h=paymentUI(row());let tree=h.render();
  await h.find(tree,n=>n.type==="button"&&n.props["data-action"]==="pay").props.onClick();
  tree=h.render();assert.equal(h.find(tree,n=>n.type==="button"&&n.props["data-action"]==="pay"),null);
  h.find(tree,n=>n.type===h.Script).props.onReady();
  assert.equal(h.sdk.length,1);assert.equal(h.calls.filter(c=>c.kind==="session").length,1);
});

test("an existing unpaid checkout switches to wallet through the mobile-equivalent V2 action",async()=>{
  const calls=[];
  const api=load("src/lib/api/zuwara/checkouts.ts",{"server-only":{},"@/lib/auth/session":{patientApi:async(path,options)=>{
    calls.push({path,options});
    if(path.endsWith("/payment-options"))return{data:{appointment_id:123,can_switch_method:true,has_invoice:false,invoice_url:null,checkout:{checkout_id:row().checkout_id,status:"pending",payment_method:"myfatoorah",can_resume:true}}};
    return{data:{appointment_id:123,appointment_status:0}};
  }}});
  assert.deepEqual(await api.continueAppointmentPayment("123","wallet"),{checkoutId:null});
  assert.equal(calls.length,2);assert.equal(calls[1].path,"/checkouts/"+row().checkout_id+"/method");
  assert.deepEqual(calls[1].options.body,{payment_method:"wallet"});
  assert.ok(!calls.some(c=>c.path.endsWith("/pay-wallet")||c.path==="/appointments"));
});
test("same-method resume and reviewing payments open the existing checkout without a second charge",async()=>{
  for(const status of ["pending","verifying","paid","review_required"]) {
    const calls=[];
    const api=load("src/lib/api/zuwara/checkouts.ts",{"server-only":{},"@/lib/auth/session":{patientApi:async path=>{calls.push(path);return{data:{appointment_id:123,can_switch_method:false,has_invoice:false,invoice_url:null,checkout:{checkout_id:row().checkout_id,status,payment_method:"myfatoorah",can_resume:status==="pending"}}};}}});
    assert.deepEqual(await api.continueAppointmentPayment("123","myfatoorah"),{checkoutId:row().checkout_id});
    assert.equal(calls.length,1);
  }
});
test("the recovery page offers existing payment and method switching rather than a repeated wallet error",async()=>{
  const ui=load("src/app/[locale]/dashboard/appointments/[id]/pay/page.tsx",{
    "next/navigation":{redirect(){throw Error("redirect");},unstable_rethrow(){}},"next-intl/server":{getLocale:async()=>"en"},
    "@/lib/api/zuwara/checkouts":{readPaymentOptions:async()=>({appointment_id:123,can_switch_method:true,has_invoice:false,checkout:{checkout_id:row().checkout_id,status:"pending",payment_method:"myfatoorah",can_resume:true,expires_at:"2099-01-01T10:00:00Z"}})},
    "@/lib/api/zuwara/v2":{ZuwaraV2Error:class extends Error{}},
    "@/lib/api/zuwara/appointments":{loadAppointment:async()=>({kind:"normal",status:{code:7},appointment_number:"APT-123",amount:{payable_halalas:300}}),isTherapyAppointment:()=>false},
    "@/lib/auth/session":{requireSession:async()=>({})},"./payment.module.css":{},"./PaymentSubmit":{__esModule:true,default:()=>React.createElement("button",null,"Continue to payment")},
  });
  const html=renderToStaticMarkup(await ui.default({params:Promise.resolve({id:"123",locale:"en"}),searchParams:Promise.resolve({method:"wallet",error:"EXISTING_GATEWAY_PAYMENT"})}));
  assert.ok(html.includes("Resume existing payment"));assert.ok(html.includes("Change payment method"));assert.ok(html.includes("Checkout expires:"));
  assert.ok(!html.includes("A checkout or invoice already exists. Verify that payment before paying again."));
  assert.ok(html.includes('name="method" value="wallet"'));
});

import assert from "node:assert/strict";
import fs from "node:fs";
import {createRequire} from "node:module";
import test from "node:test";
import ts from "typescript";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
const dependency=createRequire(import.meta.url);
function load(path,mocks={}) {
  const source=fs.readFileSync(new URL("../"+path,import.meta.url),"utf8");
  const {outputText}=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}});
  const exports={};new Function("require","exports",outputText)(name=>name in mocks?mocks[name]:dependency(name),exports);return exports;
}
function bookingUI(quoted,ar=false,previewOverride) {
  let index=0;
  const quote={token:"original-signed-quote",payableHalalas:300,currency:"SAR"};
  const state=["2026-12-20",15,"1200",null,"Review symptoms","myfatoorah",["1200"],false,"","",quoted?quote:null,false,false];
  const routes=[],effects=[],calls=[];
  const Component=load("src/app/[locale]/healthcare/consultants/[slug]/book/ConsultationBooking.tsx",{
    react:{...React,useState(initial){const i=index++;if(!(i in state))state[i]=initial;return[state[i],v=>{state[i]=v;}];},useRef:()=>({current:0}),useEffect(fn){effects.push(fn);}},
    "@/i18n/use-ui-text":{useUiText:()=>s=>s},"next-intl":{useLocale:()=>ar?"ar":"en"},
    "@/i18n/navigation":{Link:({children,...props})=>React.createElement("a",props,children),useRouter:()=>({push:path=>routes.push(path),refresh(){}})},
    "@/lib/payments/booking-recovery":load("src/lib/payments/booking-recovery.ts"),
    "@/lib/api/zuwara/booking-errors":{bookingPreviewError:()=>"Error"},"@/lib/api/zuwara/booking-options":{bookingConsultationOptions:()=>["online"]},
    "@/lib/api/zuwara/slugs":{doctorSlug:()=>"doctor-1"},"./consultation-booking.module.css":{},
    "./actions":{slotsAction:async()=>[],previewAction:async input=>{calls.push({kind:"preview",input});return previewOverride ? previewOverride(input) : {ok:true,quote};},createBookingAction:async()=>{calls.push({kind:"create"});return {ok:true,booking:{id:123,requiresPayment:true,paymentMethod:"myfatoorah",checkoutId:"checkout-123"}};}},
  }).default;
  const render=()=>{index=0;effects.length=0;return Component({identity:"patient-test",doctor:{id:1,name:"Test Doctor",consultation_types:["online"],duration_options:[{minutes:15}]},dependents:[],today:"2026-12-20"});};
  function nodes(tree,predicate){if(!tree||typeof tree!=="object")return[];return[...(predicate(tree)?[tree]:[]),...React.Children.toArray(tree.props?.children).flatMap(c=>nodes(c,predicate))];}
  return {render,nodes,routes,effects,calls};
}
test("booking has one final submit action and no price-review button in both languages",()=>{
  for(const ar of [false,true])for(const quoted of [false,true]) {
    const h=bookingUI(quoted,ar),tree=h.render();
    const actions=h.nodes(tree,n=>n.type==="button"&&n.props.form==="consultation-booking-form");
    assert.equal(actions.length,1);assert.equal(actions[0].props.type,"submit");
    assert.equal(Boolean(actions[0].props.disabled),!quoted);
    const html=renderToStaticMarkup(tree);assert.ok(!html.includes("Review appointment price"));
  }
});
test("one final confirmation navigates a quoted gateway booking directly to its checkout",async()=>{
  const values=new Map();globalThis.sessionStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  const h=bookingUI(true),tree=h.render();
  const form=h.nodes(tree,n=>n.type==="form")[0];await form.props.onSubmit({preventDefault(){}});
  // The event handler deliberately does not return the async mutation promise.
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(h.routes,["/dashboard/checkouts/checkout-123"]);
  assert.equal(h.calls.filter(c=>c.kind==="create").length,1);
});
test("price loads automatically without creating a booking or taking payment",async()=>{
  const h=bookingUI(false);h.render();const cleanup=h.effects[2]();
  try {
    assert.equal(h.calls.length,0);
    await new Promise(resolve=>setTimeout(resolve,520));
    assert.equal(h.calls.filter(c=>c.kind==="preview").length,1);
    assert.equal(h.calls.filter(c=>c.kind==="create").length,0);
    const tree=h.render();const action=h.nodes(tree,n=>n.type==="button"&&n.props.form==="consultation-booking-form")[0];
    assert.equal(action.props.disabled,false);
  } finally {cleanup();}
});
test("an outdated automatic price cannot replace the latest payment-method quote",async()=>{
  let oldResolve;
  const h=bookingUI(false,false,input=>input.payment_method==="myfatoorah"?new Promise(resolve=>{oldResolve=resolve;}):Promise.resolve({ok:true,quote:{token:"new-method-quote",payableHalalas:999,currency:"SAR"}}));
  let tree=h.render();const oldCleanup=h.effects[2]();await new Promise(resolve=>setTimeout(resolve,520));
  h.nodes(tree,n=>n.type==="input"&&n.props.name==="payment-method"&&n.props.value==="tamara")[0].props.onChange();
  oldCleanup();tree=h.render();const newCleanup=h.effects[2]();
  try {
    await new Promise(resolve=>setTimeout(resolve,520));
    oldResolve({ok:true,quote:{token:"old-method-quote",payableHalalas:100,currency:"SAR"}});
    await new Promise(resolve=>setImmediate(resolve));
    const html=renderToStaticMarkup(h.render());assert.ok(html.includes("9.99"));assert.ok(!html.includes("1.00"));
    assert.equal(h.calls.filter(c=>c.kind==="create").length,0);
  } finally {newCleanup();}
});
test("booking action starts only the chosen checkout and retains the booking when checkout fails",async()=>{
  for(const [requiresPayment,fail] of [[false,false],[true,false],[true,true]]){
    const calls=[];
    const api=load("src/app/[locale]/healthcare/consultants/[slug]/book/actions.ts",{
      "@/lib/api/zuwara/booking":{createBooking:async token=>{calls.push(["booking",token]);return{id:123,requiresPayment,paymentMethod:"tamara"};}},
      "@/lib/api/zuwara/checkouts":{startCheckout:async(id,method)=>{calls.push(["checkout",id,method]);if(fail)throw Error("Timeout");return{checkout_id:"checkout-123"};}},
      "next/navigation":{unstable_rethrow(){}},"@/lib/api/zuwara/v2":{ZuwaraV2Error:class extends Error{}},
    });
    const result=await api.createBookingAction("original-signed-quote");
    assert.equal(result.ok,true);assert.equal(result.booking.id,123);
    assert.equal(result.booking.checkoutId,requiresPayment&&!fail?"checkout-123":null);
    assert.equal(calls.filter(c=>c[0]==="booking").length,1);
    assert.equal(calls.filter(c=>c[0]==="checkout").length,requiresPayment?1:0);
    if(requiresPayment)assert.deepEqual(calls[1],["checkout","123","tamara"]);
  }
});

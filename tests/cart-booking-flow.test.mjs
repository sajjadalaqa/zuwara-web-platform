
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import test from 'node:test';
import ts from 'typescript';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const dependency=createRequire(import.meta.url);
function load(path,mocks={}){const {outputText}=ts.transpileModule(fs.readFileSync(new URL('../'+path,import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}});const exports={};new Function('require','exports',outputText)(name=>name in mocks?mocks[name]:dependency(name),exports);return exports;}
const model=load('src/lib/cart/model.ts'),copy=load('src/lib/cart/copy.ts'),booking=load('src/lib/cart/booking-copy.ts'),availabilityErrors=load('src/lib/cart/availability-errors.ts');
const addressLocation=load("src/lib/cart/address-location.ts");
const experience=load('src/lib/cart/experience-copy.ts'),geolocation=load('src/lib/cart/geolocation.ts');
const scheduling=load('src/lib/cart/scheduling.ts'),scheduleCopy=load('src/lib/cart/scheduling-copy.ts');
const css=new Proxy({},{get:(_,name)=>name==='__esModule'?false:String(name)});
const ClockTimeField=load('src/components/cart/ClockTimeField.tsx',{'@/lib/cart/scheduling':scheduling,'@/lib/cart/scheduling-copy':scheduleCopy,'./BookingExperience.module.css':{default:css}}).default;
function harness(path,props,mocks){let index=0,effects=[];const hooks=[];const same=(a,b)=>a&&b&&a.length===b.length&&a.every((v,i)=>Object.is(v,b[i]));const react={...React,
 useState(initial){const i=index++;hooks[i]??={value:typeof initial==='function'?initial():initial};return [hooks[i].value,value=>{hooks[i].value=typeof value==='function'?value(hooks[i].value):value;}];},
 useId(){return 'test-id-'+index++;},
 useTransition(){return [false,run=>void run()];},
 useRef(initial){const i=index++;hooks[i]??={value:{current:initial}};return hooks[i].value;},
 useMemo(fn,deps){const i=index++;if(!same(hooks[i]?.deps,deps))hooks[i]={value:fn(),deps};return hooks[i].value;},
 useEffect(fn,deps){const i=index++;if(!same(hooks[i]?.deps,deps)){hooks[i]?.cleanup?.();hooks[i]={deps};effects.push(()=>hooks[i].cleanup=fn());}}
};const Component=load(path,{react,'@/lib/cart/scheduling':scheduling,'@/lib/cart/scheduling-copy':scheduleCopy,'./ClockTimeField':{default:ClockTimeField},'@/components/cart/ClockTimeField':{default:ClockTimeField},'@/lib/cart/experience-copy':experience,'@/lib/cart/geolocation':geolocation,'@/lib/cart/address-location':addressLocation,'./BookingExperience.module.css':css,'@/components/cart/BookingExperience.module.css':css,'next/dynamic':{default:()=>function TestVectorMap(){return null;}},...mocks}).default;return {render(){index=0;const tree=Component(props);const pending=effects;effects=[];for(const run of pending)run();return tree;},dispose(){for(const hook of hooks)hook?.cleanup?.();}};}
function nodes(tree,predicate){if(tree==null||typeof tree==='boolean')return [];if(Array.isArray(tree))return tree.flatMap(t=>nodes(t,predicate));if(!React.isValidElement(tree))return [];return [...(predicate(tree)?[tree]:[]),...nodes(tree.props.children,predicate)];}
const label=node=>typeof node==='string'?node:Array.isArray(node)?node.map(label).join(''):React.isValidElement(node)?label(node.props.children):'';
const button=(tree,text)=>nodes(tree,n=>n.type==='button'&&label(n)===text)[0];
function openTimes(h){button(h.render(),'Continue to time').props.onClick();return h.render();}
function selectDay(h,date){let tree=h.render();const change=button(tree,'Change date');if(change){change.props.onClick();tree=h.render();}const dayLabel=new Intl.DateTimeFormat('en',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));let day=nodes(tree,n=>n.props['aria-label']===dayLabel)[0];if(!day){nodes(tree,n=>n.props['aria-label']==='Next month')[0].props.onClick();day=nodes(h.render(),n=>n.props['aria-label']===dayLabel)[0];}day.props.onClick();return openTimes(h);}
const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
function setup(){const prior={localStorage:globalThis.localStorage,window:globalThis.window,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame};globalThis.localStorage={getItem:()=>null};globalThis.window={scrollTo:()=>{}};globalThis.requestAnimationFrame=fn=>{fn();return 1;};globalThis.cancelAnimationFrame=()=>{};return()=>{globalThis.localStorage=prior.localStorage;globalThis.window=prior.window;globalThis.requestAnimationFrame=prior.requestAnimationFrame;globalThis.cancelAnimationFrame=prior.cancelAnimationFrame;};}
const options={items:[],providers:[{id:7,name:'Medical Co'}],addresses:[{id:4,label:'Home'}],minutes:15};
function cartHarness(value=options,lookupCartAddressAction=async()=>({ok:false})){const item={serviceId:10,quantity:1,name:'Test',unitHalalas:15000};const state={items:[item],completed:[]};let discovered=0;const props={locale:'en',identity:'patient'};const picker=()=>null;const h=harness('src/app/[locale]/cart/CartView.tsx',props,{
 'next/navigation':{useSearchParams:()=>new URLSearchParams()},
 '@/components/cart/BookingTimePicker':{default:picker},'@/components/cart/VisitAddressForm':{default:()=>null},
 '@/components/cart/store':{useServiceCart:()=>state,useCartReady:()=>true},
 '@/i18n/navigation':{Link:({children,...props})=>React.createElement('a',props,children)},
 '@/lib/cart/model':model,'@/lib/cart/availability-errors':availabilityErrors,'@/lib/cart/copy':copy,'@/lib/cart/booking-copy':booking,
 '@/components/cart/Cart.module.css':css,'./actions':{lookupCartAddressAction,previewCartAction:async()=>({ok:true,value:{token:'review-token',amountHalalas:15200,priceLines:[]}}),prepareCartAction:async()=>{discovered++;return {ok:true,value};}},
 });return {h,picker,discovered:()=>discovered};}
async function proceedToCheckout(h){
 const tree=h.render();
 assert.equal(nodes(tree,n=>n.props.name==='cart-provider').length,0);
 button(tree,'Proceed to checkout').props.onClick();
 h.render();
 await flush();
 return h.render();
}
function chooseSavedAddress(h){
 button(h.render(),'Choose a saved address').props.onClick();
 const choices=nodes(h.render(),n=>n.props.name==='cart-address');
 assert.ok(choices.every(choice=>!choice.props.checked));

 assert.equal(choices.length,1);
 choices[0].props.onChange();
 return h.render();
}
test('cart discovers matching providers but requires an explicit choice even for a sole provider',async()=>{const restore=setup();const {h,picker,discovered}=cartHarness();try{h.render();await flush();assert.equal(discovered(),0);let tree=await proceedToCheckout(h);assert.equal(discovered(),1);const choices=nodes(tree,n=>n.props.name==='cart-provider');assert.equal(choices[0].props.checked,false);assert.equal(button(tree,'Continue').props.disabled,true);assert.equal(choices.length,1);choices[0].props.onChange();tree=h.render();assert.equal(button(tree,'Continue').props.disabled,false);const summary=nodes(tree,n=>n.type==='aside'&&n.props['aria-labelledby']==='visit-summary-title')[0];assert.match(renderToStaticMarkup(summary),/Medical Co/);assert.doesNotMatch(renderToStaticMarkup(summary),/Booking Date &amp; Slot|Your Address|In this visit/);assert.equal(button(tree,'Choose Date & Time'),undefined);button(tree,'Continue').props.onClick();tree=h.render();const html=renderToStaticMarkup(tree);assert.ok(html.includes('Book Services'));assert.ok(html.includes('Your Address'));assert.ok(html.includes('Description'));assert.ok(html.includes('Choose Date &amp; Time'));assert.ok(!html.includes('Find available times'));assert.equal(button(tree,'Choose Date & Time').props.disabled,true);assert.doesNotMatch(html,/>Home</);tree=chooseSavedAddress(h);button(tree,'Choose Date & Time').props.onClick();tree=h.render();const dialog=nodes(tree,n=>n.type===picker)[0];assert.equal(dialog.props.providerId,7);assert.equal(dialog.props.addressId,4);dialog.props.onSelect(model.todayInRiyadh(),'10:00',{amountHalalas:15200,priceLines:[],timezone:'UTC'});tree=h.render();assert.equal(button(tree,'Confirm booking'),undefined);button(tree,'Review booking').props.onClick();await flush();tree=h.render();const review=nodes(tree,n=>n.type==='dialog'&&n.props['aria-labelledby']==='cart-review-title')[0];assert.match(renderToStaticMarkup(review),/Medical Co/);assert.match(renderToStaticMarkup(review),/Home/);assert.ok(button(review,'Confirm booking'));button(review,'Change details').props.onClick();assert.equal(button(h.render(),'Confirm booking'),undefined);}finally{h.dispose();restore();}});
test('multiple providers require a choice before Continue, without requiring an address on the provider step',async()=>{const restore=setup();const {h}=cartHarness({...options,providers:[{id:7,name:'One'},{id:8,name:'Two'}],addresses:[]});try{let tree=await proceedToCheckout(h);assert.equal(button(tree,'Continue').props.disabled,true);const choices=nodes(tree,n=>n.props.name==='cart-provider');assert.equal(choices.length,2);choices[1].props.onChange();tree=h.render();assert.equal(button(tree,'Continue').props.disabled,false);button(tree,'Continue').props.onClick();tree=h.render();assert.equal(button(tree,'Choose Date & Time').props.disabled,true);assert.ok(renderToStaticMarkup(tree).includes('Save or select your visit address'));}finally{h.dispose();restore();}});
function slotHarness(action){let chosen;const h=harness('src/components/cart/BookingTimePicker.tsx',{lines:[{serviceId:10,quantity:1}],providerId:7,addressId:4,locale:'en',initialDate:model.todayInRiyadh(),onSelect:(...args)=>chosen=args,onClose:()=>{}},{'@/app/[locale]/cart/actions':{cartSlotsAction:async(...args)=>{const result=await action(...args);return result.ok?{...result,value:{schedulingMode:'configured_slots',requiresConfiguredSlot:true,timezone:'Asia/Riyadh',serverTime:null,...result.value}}:result;}},'@/lib/cart/availability-errors':availabilityErrors,'@/lib/cart/copy':copy,'@/lib/cart/booking-copy':booking,'@/lib/cart/model':model,'./Cart.module.css':css});return {h,chosen:()=>chosen};}
test('opening date/time fetches slots automatically and returns the selected backend time and price',async()=>{const calls=[],value={slots:['09:00','10:00'],minutes:15,amountHalalas:15200,priceLines:[]};const {h,chosen}=slotHarness(async(...args)=>{calls.push(args);return {ok:true,value};});try{let tree=openTimes(h);assert.ok(renderToStaticMarkup(tree).includes('Loading available times'));await flush();tree=h.render();assert.equal(calls.length,1);assert.deepEqual(calls[0],[[{serviceId:10,quantity:1}],7,model.todayInRiyadh(),4]);assert.equal(button(tree,'Use selected time').props.disabled,true);button(tree,'10:00').props.onClick();tree=h.render();assert.equal(button(tree,'Use selected time').props.disabled,false);button(tree,'Use selected time').props.onClick();assert.deepEqual(chosen(),[model.todayInRiyadh(),'10:00',{schedulingMode:'configured_slots',requiresConfiguredSlot:true,timezone:'Asia/Riyadh',serverTime:null,...value}]);}finally{h.dispose();}});
test('changing dates clears old slots and ignores a late response for the previous date',async()=>{const pending=[];const {h}=slotHarness((...args)=>new Promise(resolve=>pending.push({args,resolve})));try{openTimes(h);pending[0].resolve({ok:true,value:{slots:['09:00'],minutes:15,amountHalalas:15200,priceLines:[]}});await flush();let tree=h.render();button(tree,'09:00').props.onClick();tree=h.render();tree=selectDay(h,model.todayInRiyadh(1));assert.equal(button(tree,'09:00'),undefined);assert.equal(button(tree,'Use selected time').props.disabled,true);tree=selectDay(h,model.todayInRiyadh(2));pending[1].resolve({ok:true,value:{slots:['11:00'],minutes:15,amountHalalas:15200,priceLines:[]}});await flush();tree=h.render();assert.equal(button(tree,'11:00'),undefined);pending[2].resolve({ok:true,value:{slots:['12:00'],minutes:15,amountHalalas:15200,priceLines:[]}});await flush();tree=h.render();assert.ok(button(tree,'12:00'));assert.equal(button(tree,'Use selected time').props.disabled,true);}finally{h.dispose();}});
test('empty availability and backend coverage errors remain distinct',async()=>{for(const result of [{ok:true,value:{slots:[],minutes:15,amountHalalas:15200,priceLines:[]}},{ok:false,code:'ADDRESS_NOT_COVERED'}]){const {h}=slotHarness(async()=>result);try{openTimes(h);await flush();const tree=h.render(),html=renderToStaticMarkup(tree);if(result.ok){assert.ok(html.includes('No times available on this date'));assert.equal(button(tree,'Retry'),undefined);}else{assert.ok(html.includes('not available at that address'));assert.ok(button(tree,'Retry'));assert.ok(!html.includes('No times available on this date'));}}finally{h.dispose();}}});


test('current location visibly selects a pin and fills an editable address label before saving',async()=>{
 const restore=setup(); globalThis.window.isSecureContext=true; const prior=Object.getOwnPropertyDescriptor(globalThis,'navigator');
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{geolocation:{getCurrentPosition:success=>success({coords:{latitude:24.75,longitude:46.7}})}}});
 const h=harness('src/components/cart/VisitAddressForm.tsx',{locale:'en',mapboxToken:'pk.test-token',disabled:false,onSaved:()=>{},onBusyChange:()=>{}},{'@/app/[locale]/cart/actions':{lookupCartAddressAction:async()=>({ok:true,value:[{label:'King Fahd Road, Riyadh'}]})},'@/lib/cart/booking-copy':booking,'@/lib/cart/availability-errors':availabilityErrors,'@/lib/cart/copy':copy,'./Cart.module.css':css});
 try{let tree=h.render();assert.equal(button(tree,'Save address').props.disabled,true);await button(tree,'Use Current Location').props.onClick();await flush();tree=h.render();assert.equal(nodes(tree,n=>n.props.name==='lat')[0].props.value,'24.75');assert.equal(nodes(tree,n=>n.props.name==='long')[0].props.value,'46.7');assert.equal(button(tree,'Save address').props.disabled,false);assert.ok(renderToStaticMarkup(tree).includes('King Fahd Road, Riyadh'));assert.equal(nodes(tree,n=>n.props.name==='address')[0].props.value,'King Fahd Road, Riyadh');button(tree,'Choose from map').props.onClick();tree=h.render();const map=nodes(tree,n=>n.props.token==='pk.test-token'&&typeof n.props.onPick==='function')[0];assert.deepEqual(map.props.pin,{lat:24.75,long:46.7});map.props.onPick({lat:24.751,long:46.701});await flush();tree=h.render();assert.equal(button(tree,'Save address').props.disabled,false);button(tree,'Choose from map').props.onClick();tree=h.render();assert.equal(nodes(tree,n=>n.props.name==='lat')[0].props.value,'24.751');assert.equal(nodes(tree,n=>n.props.name==='long')[0].props.value,'46.701');}finally{h.dispose();restore();if(prior)Object.defineProperty(globalThis,'navigator',prior);else delete globalThis.navigator;}
});


test('availability failures show the failed step and a safe request reference instead of hiding every error',async()=>{
 const diagnostic={stage:'selection',code:'D4H_UNAVAILABLE',status:500,requestId:'request-123'};
 const {h}=slotHarness(async()=>({ok:false,code:'D4H_UNAVAILABLE',diagnostic}));
 try{openTimes(h);await flush();const html=renderToStaticMarkup(h.render());assert.ok(html.includes("price and address coverage could not be confirmed"));assert.ok(html.includes('Support details'));assert.ok(html.includes('selection / D4H_UNAVAILABLE / HTTP 500 / request-123'));assert.ok(!html.includes('No times available'));}finally{h.dispose();}
 assert.deepEqual(availabilityErrors.availabilityDiagnostic('selection','<raw error>',999,'token with spaces','private data'),{stage:'selection',code:'CHECKOUT_UNAVAILABLE'});
 assert.match(availabilityErrors.availabilityError({stage:'selection',code:'D4H_UNAVAILABLE',status:401},'en','fallback'),/Sign in again/);
 assert.match(availabilityErrors.availabilityError({stage:'response',code:'INVALID_RESPONSE',reason:'availability.slots'},'en','fallback'),/response could not be read/);
});

test('server availability errors retain stage, HTTP status and request ID without returning backend messages or submitted data',async()=>{
 class ApiError extends Error{constructor(){super('private backend text');this.code='D4H_UNAVAILABLE';this.status=500;this.requestId='request-123';}}
 class CartError extends Error{}
 const logs=[],prior=console.error;console.error=(...args)=>logs.push(args);
 try{
 const api=load('src/app/[locale]/cart/actions.ts',{
  'next-intl/server':{getLocale:async()=> 'en'},'next/navigation':{unstable_rethrow:()=>{}},
  '@/lib/cart/availability-errors':availabilityErrors,
  '@/lib/api/d4h/cart':{CartError,cartSlots:async(_lines,_provider,_date,_locale,_address,onStage)=>{onStage('selection');throw new ApiError();}},
  '@/lib/api/d4h/v2':{D4hV2Error:ApiError},
 });
 const result=await api.cartSlotsAction([{serviceId:10,quantity:1}],7,model.todayInRiyadh(),4);
 assert.equal(result.ok,false);assert.deepEqual(result.diagnostic,{stage:'selection',code:'D4H_UNAVAILABLE',status:500,requestId:'request-123'});
 assert.equal(logs.length,1);assert.ok(!JSON.stringify([result,logs]).includes('private backend text'));assert.ok(!JSON.stringify(logs).includes('serviceId'));
 }finally{console.error=prior;}
});


test('location lookup retries without high accuracy when the device cannot provide a precise fix',async()=>{
 const calls=[];const point=await geolocation.locateVisit({getCurrentPosition(success,failure,options){calls.push(options);if(calls.length===1)failure({code:2});else success({coords:{latitude:24.7,longitude:46.6,accuracy:80}});}});
 assert.deepEqual(calls.map(c=>c.enableHighAccuracy),[true,false]);assert.deepEqual(point,{lat:24.7,long:46.6,accuracy:80});
});
test('location permission denial is not retried and blocked or insecure contexts produce clear error codes',async()=>{
 let count=0;await assert.rejects(()=>geolocation.locateVisit({getCurrentPosition(_success,failure){count++;failure({code:1});}}),error=>error.code==='denied');assert.equal(count,1);
 await assert.rejects(()=>geolocation.locateVisit(undefined),error=>error.code==='unavailable');
 await assert.rejects(()=>geolocation.locateVisit(undefined,false),error=>error.code==='insecure');
 await assert.rejects(()=>geolocation.locateVisit({getCurrentPosition(_success,failure){failure({code:3});}}),error=>error.code==='timeout');
});
test('denied location permission displays actionable browser guidance while leaving map selection usable',async()=>{
 const restore=setup(); globalThis.window.isSecureContext=true; const prior=Object.getOwnPropertyDescriptor(globalThis,'navigator');Object.defineProperty(globalThis,'navigator',{configurable:true,value:{geolocation:{getCurrentPosition(_success,failure){failure({code:1});}}}});
 const h=harness('src/components/cart/VisitAddressForm.tsx',{locale:'en',mapboxToken:'pk.test-token',disabled:false,onSaved:()=>{},onBusyChange:()=>{}},{'@/app/[locale]/cart/actions':{},'@/lib/cart/booking-copy':booking,'@/lib/cart/copy':copy,'./Cart.module.css':css});
 try{let tree=h.render();await button(tree,'Use Current Location').props.onClick();await flush();tree=h.render();const html=renderToStaticMarkup(tree);assert.ok(html.includes('Location access is blocked'));assert.ok(html.includes('browser address bar'));assert.equal(button(tree,'Save address').props.disabled,true);button(tree,'Choose from map').props.onClick();tree=h.render();assert.ok(nodes(tree,n=>n.props.label==='Click the map to select your visit location.' && typeof n.props.onPick==='function').length);}finally{h.dispose();restore();if(prior)Object.defineProperty(globalThis,'navigator',prior);else delete globalThis.navigator;}
});


test('clock-picker mode allows an arbitrary future minute with empty configured slots and shows the returned timezone',async()=>{
 const value={slots:[],schedulingMode:'clock_picker',requiresConfiguredSlot:false,timezone:'UTC',serverTime:new Date().toISOString(),minutes:15,amountHalalas:15200,priceLines:[]};
 const {h,chosen}=slotHarness(async()=>({ok:true,value}));
 try{openTimes(h);await flush();let tree=h.render();assert.ok(renderToStaticMarkup(tree).includes('Choose with clock'));assert.ok(renderToStaticMarkup(tree).includes('Booking timezone: UTC'));assert.ok(!renderToStaticMarkup(tree).includes('No times available'));const tomorrow=scheduling.todayInTimezone('UTC',1);tree=selectDay(h,tomorrow);await flush();tree=h.render();const field=nodes(tree,n=>n.type===ClockTimeField)[0];field.props.onChange('10:17');tree=h.render();assert.equal(button(tree,'Use selected time').props.disabled,false);button(tree,'Use selected time').props.onClick();assert.equal(chosen()[0],tomorrow);assert.equal(chosen()[1],'10:17');assert.equal(chosen()[2].timezone,'UTC');}finally{h.dispose();}
});
test('clock-picker mode rejects a past local time using server time rather than the browser timezone',async()=>{
 const value={slots:[],schedulingMode:'clock_picker',requiresConfiguredSlot:false,timezone:'UTC',serverTime:new Date().toISOString(),minutes:15,amountHalalas:15200,priceLines:[]};
 const {h}=slotHarness(async()=>({ok:true,value}));
 try{let tree=selectDay(h,scheduling.todayInTimezone('UTC'));await flush();tree=h.render();const field=nodes(tree,n=>n.type===ClockTimeField)[0];field.props.onChange('00:00');tree=h.render();assert.equal(button(tree,'Use selected time').props.disabled,true);assert.ok(renderToStaticMarkup(tree).includes('Choose a future date and time'));}finally{h.dispose();}
});


test('normal service UI accepts an arbitrary clock time with no slots and retains its provider for preview',async()=>{
 const restore=setup(),calls=[];
 const schedule={slots:[],schedulingMode:'clock_picker',requiresConfiguredSlot:false,timezone:'UTC',serverTime:'2030-06-15T08:00:00Z'};
 const h=harness('src/app/[locale]/provider/[id]/book/BookingFlow.tsx',{provider:{id:67,name:'Provider'},services:[{id:10,name:'Service',minutes:15}],addresses:[{id:3,label:'Home'}],identity:{name:'Patient',phone:'+966500000000',email:''}}, {
 'next-intl':{useLocale:()=> 'en',useTranslations:()=>key=>key},'@/i18n/use-ui-text':{useUiText:()=>x=>x},'@/i18n/navigation':{Link:({children,...p})=>React.createElement('a',p,children)},'./booking.module.css':css,
 './booking-api':{homeSlotsAction:async(...args)=>{calls.push(args);return schedule;},previewHomeAction:async input=>{calls.push(input);return {ok:true,quote:{token:'quote',amountHalalas:15200}};}}
 });
 try{h.render();await flush();h.render();let tree=h.render();assert.ok(renderToStaticMarkup(tree).includes('June 2030'));button(tree,'today').props.onClick();h.render();await flush();h.render();tree=h.render();const clock=nodes(tree,n=>n.type===ClockTimeField)[0];assert.ok(clock);clock.props.onChange('10:17');tree=h.render();assert.equal(button(tree,'continue').props.disabled,false);button(tree,'continue').props.onClick();tree=h.render();await button(tree,'Review price').props.onClick();tree=h.render();assert.equal(calls.at(-1).providerId,67);assert.equal(calls.at(-1).addressId,3);assert.equal(calls.at(-1).date,'2030-06-15');assert.equal(calls.at(-1).time,'10:17');assert.ok(renderToStaticMarkup(tree).includes('UTC'));}finally{h.dispose();restore();}
});

test("typed addresses can be matched and saved with the selected coordinates",async()=>{
 const calls=[];
 let saved;
 const h=harness('src/components/cart/VisitAddressForm.tsx',{locale:'en',mapboxToken:'pk.test-token',disabled:false,onSaved:value=>{saved=value;},onBusyChange:()=>{}},{
  '@/app/[locale]/cart/actions':{
   lookupCartAddressAction:async query=>{calls.push(query);return {ok:true,value:[{label:'Building 22, Riyadh',lat:24.75,long:46.7,needsPin:false}]};},
   saveCartAddressAction:async fd=>{calls.push(Object.fromEntries(fd));return {ok:true,value:{id:12,label:'Building 22, Riyadh'}};},
  },
  '@/lib/cart/booking-copy':booking,'@/lib/cart/copy':copy,'./Cart.module.css':css,
 });
 const submit=(tree,values)=>nodes(tree,n=>n.type==='form')[0].props.onSubmit({
  preventDefault(){},currentTarget:values,
 });
 const OriginalFormData=globalThis.FormData;
 globalThis.FormData=class extends Map{constructor(values){super(Object.entries(values));}};
 try{
  let tree=h.render();
  nodes(tree,n=>n.props.name==='address')[0].props.onChange({target:{value:'Building 22 Riyadh'}});
  tree=h.render();
  await submit(tree,{});
  tree=h.render();
  assert.ok(button(tree,"Type address manually"));
  assert.deepEqual(calls,['Building 22 Riyadh',{address:'Building 22 Riyadh',lat:'24.75',long:'46.7'}]);
  assert.deepEqual(saved,{id:12,label:'Building 22, Riyadh'});
 }finally{globalThis.FormData=OriginalFormData;h.dispose();}
});

test("a saved address with missing coordinates offers editing before time selection",async()=>{
 const restore=setup();
 const {h}=cartHarness({...options,addresses:[{id:4,label:'Riyadh',locationState:'coordinates-missing'}]});
 try{
  let tree=await proceedToCheckout(h);
  nodes(tree,n=>n.props.name==='cart-provider')[0].props.onChange();
  button(h.render(),'Continue').props.onClick();tree=h.render();
  assert.equal(button(tree,'Choose Date & Time').props.disabled,true);
  tree=chooseSavedAddress(h);
  nodes(tree,n=>n.type==='button'&&n.props['aria-label']==='Set address location')[0].props.onClick();
  assert.equal(nodes(h.render(),n=>n.props.editing?.id===4).length,1);
 }finally{h.dispose();restore();}
});

test('hour and minute taps on the clock dial update the booking time',()=>{
 const props={schedule:{slots:[],timezone:'UTC'},date:'2030-06-16',time:'',locale:'en',now:Date.parse('2030-06-15T08:00Z'),onChange:time=>{props.time=time;}};
 const h=harness('src/components/cart/ClockTimeField.tsx',props,{'./BookingExperience.module.css':css});
 try{
  const list=nodes(h.render(),node=>node.props['aria-label']==='Choose from time list')[0];
  assert.equal(list.props['aria-expanded'],false);
  nodes(h.render(),node=>node.props.placeholder==='HH:MM')[0].props.onClick();
  const controls=()=>nodes(h.render(),node=>node.type==='select');
  controls()[0].props.onChange({target:{value:'1'}});
  controls()[1].props.onChange({target:{value:'17'}});
  button(h.render(),'PM').props.onClick();
  button(h.render(),'Done').props.onClick();
  assert.equal(nodes(h.render(),node=>node.props['aria-label']==='Choose from time list')[0].props['aria-expanded'],false);
  assert.equal(props.time,'13:17');
  props.time='';
  button(h.render(),'Choose with clock').props.onClick();
  button(h.render(),'14').props.onClick();
  assert.equal(props.time,'14:00');
  button(h.render(),'35').props.onClick({detail:0});
  assert.equal(props.time,'14:35');
  const dial=nodes(h.render(),n=>n.props['aria-label']==='Minute'&&n.props.role==='group')[0];
  const target={getBoundingClientRect:()=>({left:0,top:0,width:300,height:300})};
  const angle=17*Math.PI/30;
  dial.props.onPointerUp({target,currentTarget:target,button:0,clientX:150+120*Math.sin(angle),clientY:150-120*Math.cos(angle)});
  assert.equal(props.time,'14:17');
 }finally{h.dispose();}
});

test('a legacy saved pin displays the resolved street address in checkout',async()=>{
 const restore=setup();
 const pin={lat:24.75,long:46.7};
 const {h}=cartHarness({...options,addresses:[{id:4,label:'Pinned visit location',legacyPin:pin,locationState:'coordinates-present'}]},async query=>{
  assert.deepEqual(query,pin);return {ok:true,value:[{label:'King Fahd Road, Riyadh',needsPin:false}]};
 });
 try{
  await proceedToCheckout(h);nodes(h.render(),n=>n.props.name==='cart-provider')[0].props.onChange();
  button(h.render(),'Continue').props.onClick();chooseSavedAddress(h);await flush();
  const html=renderToStaticMarkup(h.render());
  assert.ok(html.includes('King Fahd Road, Riyadh'));
  assert.ok(!html.includes('Pinned visit location'));
 }finally{h.dispose();restore();}
});

test("map populates the selected location and combines it with typed delivery details",async()=>{
 const restore=setup();
 const OriginalFormData=globalThis.FormData;
 globalThis.FormData=class extends Map{constructor(values){super(Object.entries(values));}};
 try{
  for(const lookupWorks of [true,false]){
   let saved;
   const h=harness('src/components/cart/VisitAddressForm.tsx',{locale:'en',mapboxToken:'pk.test-token',disabled:false,initialMode:'map',onSaved:()=>{},onBusyChange:()=>{}},{
    '@/app/[locale]/cart/actions':{
     lookupCartAddressAction:async()=>lookupWorks?{ok:true,value:[{label:'King Fahd Road, Riyadh',needsPin:false}]}:{ok:false},
     saveCartAddressAction:async fd=>{saved=Object.fromEntries(fd);return {ok:true,value:{id:12,label:saved.address}};},
    },
    '@/lib/cart/booking-copy':booking,'@/lib/cart/copy':copy,'./Cart.module.css':css,
   });
   try{
    const submit=tree=>nodes(tree,n=>n.type==='form')[0].props.onSubmit({preventDefault(){},currentTarget:{}});
    let tree=h.render();
    assert.equal(button(tree,'Save address').props.disabled,true);
    nodes(tree,n=>n.props.label===booking.bookingCopy('en').pin)[0].props.onPick({lat:24.7136,long:46.6753});
    await flush();
    tree=h.render();
    assert.equal(button(tree,'Save address').props.disabled,false);
    assert.equal(nodes(tree,n=>n.props.name==='lat').length,0);
    const address=nodes(tree,n=>n.props.name==='address')[0];
    assert.equal(address.props.value,lookupWorks?'King Fahd Road, Riyadh':'');
    if(!lookupWorks){
     assert.match(renderToStaticMarkup(tree),/Could not look up the address/);
     address.props.onChange({target:{value:'Riyadh'}});
    }
    nodes(h.render(),n=>n.props.name==='addressDetails')[0].props.onChange({target:{value:'Building 22, Apartment 4'}});
    await submit(h.render());
    assert.deepEqual(saved,{lat:'24.7136',long:'46.6753',address:lookupWorks?'Building 22, Apartment 4, King Fahd Road, Riyadh':'Building 22, Apartment 4, Riyadh'});
   }finally{h.dispose();}
  }
 }finally{globalThis.FormData=OriginalFormData;restore();}
});

test("private address lookup uses the linked D4H bearer and the raw search and reverse formats",async()=>{
 const priorFetch=globalThis.fetch;
 const priorGeocoder=process.env.VISIT_GEOCODER_URL,priorBase=process.env.D4H_V2_API_BASE_URL;
 const base="https://dashboardvisit.zuwara.sa/api/platform/v2";
 process.env.VISIT_GEOCODER_URL=base+"/geocoder";
 process.env.D4H_V2_API_BASE_URL=base;
 const calls=[];
 let patient={access_token:"linked-d4h-token"};
 class CartError extends Error{constructor(code){super(code);this.code=code;}}
 const api=load('src/app/[locale]/cart/actions.ts',{
  'next-intl/server':{getLocale:async()=> 'en'},'next/navigation':{unstable_rethrow:()=>{}},
  '@/lib/cart/availability-errors':availabilityErrors,
  '@/lib/api/d4h/cart':{CartError},'@/lib/api/d4h/v2':{D4hV2Error:class extends Error{}},
  '@/lib/auth/session':{requireSession:async()=>({session:{access_token:"primary-token"}}),readD4hSession:async()=>patient},
 });
 globalThis.fetch=async (url,options)=>{
  calls.push({url,options});
  return Response.json(url.pathname.endsWith("/search")?[{display_name:"Riyadh",lat:"24.7",lon:"46.7",place_rank:16}]:{display_name:"King Fahd Road, Riyadh"});
 };
 try{
  assert.deepEqual((await api.lookupCartAddressAction(" Riyadh ")).value,[{label:"Riyadh",lat:24.7,long:46.7,needsPin:true}]);
  assert.deepEqual((await api.lookupCartAddressAction({lat:24.7,long:46.7})).value,[{label:"King Fahd Road, Riyadh",lat:24.7,long:46.7,needsPin:false}]);
  assert.deepEqual(Object.fromEntries(calls[0].url.searchParams),{format:"json",q:"Riyadh",language:"en"});
  assert.deepEqual(Object.fromEntries(calls[1].url.searchParams),{language:'en',lat:"24.7",lon:"46.7"});
  assert.equal(calls[0].url.pathname,"/api/platform/v2/geocoder/search");
  assert.equal(calls[1].url.pathname,"/api/platform/v2/geocoder/reverse");
  assert.ok(calls.every(call=>call.options.headers.Authorization==="Bearer linked-d4h-token"&&call.options.redirect==="error"));
  delete process.env.VISIT_GEOCODER_URL;
  assert.equal((await api.lookupCartAddressAction("Riyadh")).ok,true);
  assert.equal(calls[2].url.href,calls[0].url.href);
  process.env.VISIT_GEOCODER_URL="https://example.com/geocoder";
  assert.equal((await api.lookupCartAddressAction("Riyadh")).code,"GEOCODER_UNAVAILABLE");
  patient=null;
  assert.equal((await api.lookupCartAddressAction("Riyadh")).code,"D4H_SESSION_UNAVAILABLE");
  assert.equal(calls.length,3);
 }finally{
  globalThis.fetch=priorFetch;
  if(priorGeocoder===undefined)delete process.env.VISIT_GEOCODER_URL;else process.env.VISIT_GEOCODER_URL=priorGeocoder;
  if(priorBase===undefined)delete process.env.D4H_V2_API_BASE_URL;else process.env.D4H_V2_API_BASE_URL=priorBase;
 }
});

test("home visit payment opens a success dialog only after verification and refreshes on close",async()=>{
 let verified=false, opened=0, refreshed=0, attempts=0;
 const h=harness("src/app/[locale]/dashboard/home-visits/[id]/PayVisit.tsx",{group:"group-id",reference:178,ar:false},{
  "next/navigation":{useRouter:()=>({refresh(){refreshed++;}})},
  "@/app/[locale]/provider/[id]/book/booking-api":{payHomeAction:async()=>{attempts++;return {ok:true,paid:verified};}},
  "./visit-detail.module.css":{default:css},
 });
 try{
  const tree=h.render();
  const dialog=nodes(tree,n=>n.type==="dialog")[0];
  dialog.props.ref.current={showModal(){opened++;},close(){dialog.props.onClose();}};
  const pay=button(tree,"Pay from wallet");
  pay.props.onClick();
  pay.props.onClick();
  await flush();
  assert.equal(attempts,1);
  assert.equal(opened,0);
  assert.match(renderToStaticMarkup(h.render()),/Payment is still unconfirmed/);
  verified=true;
  button(h.render(),"Pay from wallet").props.onClick();
  await flush();
  assert.equal(opened,1);
  assert.equal(refreshed,0);
  assert.equal(button(h.render(),"Paid").props.disabled,true);
  button(h.render(),"Done").props.onClick();
  assert.equal(refreshed,1);
 }finally{h.dispose();}
});

test("an unpaid booking keeps its payment receipt and leaves other services available for checkout",async()=>{
 const restore=setup();
 const lines=[{serviceId:10,quantity:1}];
 const saved=JSON.stringify({identity:"patient",token:"existing-order",receipt:"existing-receipt",lines});
 const recoveryKey="zuwara.service-checkout.v1.patient";
 const stored=new Map([[recoveryKey,saved]]);
 globalThis.localStorage={getItem:key=>stored.get(key)??null,setItem:(key,value)=>stored.set(key,value),removeItem:key=>stored.delete(key)};
 let params=new URLSearchParams();
 let resumed=0, discovered=0;
 globalThis.window.location={href:"http://localhost/cart?view=items"};
 globalThis.window.history={replaceState:()=>{params=new URLSearchParams();}};
 const state={items:[{...lines[0],name:"Sample service",unitHalalas:15200},{serviceId:20,quantity:1,name:"Other service",unitHalalas:9000}],completed:[]};
 const h=harness("src/app/[locale]/cart/CartView.tsx",{locale:"en",identity:"patient"},{
  "next/navigation":{useSearchParams:()=>params},
  "@/components/cart/BookingTimePicker":{default:()=>null},
  "@/components/cart/VisitAddressForm":{default:()=>null},
  "@/components/cart/store":{useServiceCart:()=>state,useCartReady:()=>true,completeCart:(id,booked)=>{Object.assign(state,model.removeBooked(state,id,booked));return true;}},
  "@/i18n/navigation":{Link:({children,...props})=>React.createElement("a",props,children)},
  "@/lib/cart/model":model,"@/lib/cart/copy":copy,"@/lib/cart/booking-copy":booking,
  "@/components/cart/Cart.module.css":css,
  "./actions":{prepareCartAction:async()=>{discovered++;return {ok:true,value:options};},resumeCartAction:async receipt=>{
   resumed++;
   assert.equal(receipt,"existing-receipt");
   return {ok:true,value:{id:"12345678-abcd-4321-abcd-123456789abc",paid:false,receipt,amountHalalas:15200}};
  }},
 });
 try{
  h.render();
  const resume=button(h.render(),"Resume saved checkout");
  resume.props.onClick();
  await flush();
  let tree=h.render();
  assert.ok(button(tree,"Pay from wallet"));
  const back=nodes(tree,n=>n.props.href===model.CART_ITEMS_PATH)[0];
  assert.equal(label(back),"Back to cart");
  params=new URLSearchParams("view=items");
  tree=h.render();
  assert.doesNotMatch(renderToStaticMarkup(tree),/Sample service/);
  assert.match(renderToStaticMarkup(tree),/Other service/);
  assert.equal(stored.has(recoveryKey),false);
  assert.ok(button(tree,"Proceed to checkout"));
  await button(tree,"Resume payment").props.onClick();
  await flush();
  assert.ok(button(h.render(),"Pay from wallet"));
  params=new URLSearchParams("view=items");
  tree=h.render();
  await proceedToCheckout(h);
  assert.equal(discovered,1);
  assert.equal(resumed,2);
 }finally{h.dispose();restore();}
});

test("adding a service confirms the save and links to cart items",()=>{
 let quantity=0, canSave=false, opened=0, closed=0;
 const h=harness("src/components/cart/AddToCart.tsx",{service:{id:10,name:"Home nursing",special:true}},{
  "next-intl":{useLocale:()=>"en"},
  "@/components/cart/store":{},
  "@/i18n/navigation":{Link:({children,...props})=>React.createElement("a",props,children)},
  "@/lib/cart/copy":copy,"@/lib/cart/model":model,
  "./Cart.module.css":{default:css},
  "./store":{
   useServiceCart:()=>({items:quantity?[{serviceId:10,quantity}]:[]}),
   setCartQuantity:(_item,next)=>{if(!canSave)return false;quantity=next;return true;},
  },
 });
 try{
  let tree=h.render();
  nodes(tree,n=>n.type==="dialog")[0].props.ref.current={showModal(){opened++;},close(){closed++;}};
  button(tree,copy.cartCopy("en").add).props.onClick();
  assert.equal(opened,0);
  canSave=true;
  button(h.render(),copy.cartCopy("en").add).props.onClick();
  tree=h.render();
  assert.equal(opened,1);
  assert.ok(nodes(tree,n=>n.props.href===model.CART_ITEMS_PATH&&label(n)==="View cart").length);
  button(tree,"Back to services").props.onClick();
  assert.equal(closed,1);
  assert.equal(button(tree,"Added").props.disabled,true);
  assert.equal(nodes(tree,n=>n.type==="output").length,0);
  assert.equal(nodes(tree,n=>n.props.href===model.CART_ITEMS_PATH&&label(n)==="View cart").length,2);
  assert.equal(quantity,1);
  assert.equal(opened,1);
 }finally{h.dispose();}
});

test("saved address actions announce saving, editing and confirmed deletion", async () => {
 const restore=setup();
 globalThis.window.setTimeout=()=>1;
 globalThis.window.clearTimeout=()=>{};
 const editor=()=>null;
 const row={id:7,address:"King Fahd Road, Riyadh",lat:24.7,long:46.7};
 let removed;
 const h=harness('src/app/[locale]/dashboard/addresses/AddressesUI.tsx',{rows:[row],ar:false},{
  'next/navigation':{useRouter:()=>({refresh(){}})},
  '@/components/cart/VisitAddressForm':{default:editor},
  '../_patient/actions':{mutate:async(_state,fields)=>{removed=fields.get('id');return {ok:true};}},
  './addresses.module.css':{default:css},
 });
 try{
  const form=tree=>nodes(tree,node=>node.type===editor)[0];
  const icon=(tree,name)=>nodes(tree,node=>node.type==='button'&&node.props['aria-label']===name)[0];
  const status=tree=>label(nodes(tree,node=>node.props.role==='status')[0]);
  form(h.render()).props.onSaved();
  assert.equal(status(h.render()),"Address saved.");
  icon(h.render(),"Edit address").props.onClick();
  assert.equal(form(h.render()).props.editing.id,row.id);
  form(h.render()).props.onSaved();
  assert.equal(status(h.render()),"Address updated.");
  icon(h.render(),"Delete address").props.onClick();
  assert.equal(removed,undefined);
  const dialog=nodes(h.render(),node=>node.type==="dialog")[0];
  assert.match(renderToStaticMarkup(dialog),/King Fahd Road, Riyadh/);
  button(dialog,"Delete address").props.onClick();
  await flush();
  assert.equal(removed,"7");
  assert.equal(status(h.render()),"Address deleted.");
 }finally{h.dispose();restore();}
});

test("map search centers the selected result and fills the visit address", async () => {
 const match={label:"King Fahd Road, Riyadh",lat:24.75,long:46.7,needsPin:false};
 const queries=[];
 const h=harness('src/components/cart/VisitAddressForm.tsx',
  {locale:'en',mapboxToken:'pk.test-token',disabled:false,initialMode:'map',onSaved:()=>{},onBusyChange:()=>{}},{
   '@/app/[locale]/cart/actions':{lookupCartAddressAction:async query=>{queries.push(query);return {ok:true,value:[match]};}},
   '@/lib/cart/booking-copy':booking,'@/lib/cart/copy':copy,'./Cart.module.css':css,
  });
 try{
  nodes(h.render(),node=>node.props.type==='search')[0].props.onChange({target:{value:"King Fahd"}});
  button(h.render(),"Search").props.onClick();
  await flush();
  const result=nodes(h.render(),node=>node.type==='button'&&label(node)===match.label)[0];
  assert.ok(result);
  result.props.onClick();
  const tree=h.render();
  const map=nodes(tree,node=>typeof node.props.onPick==='function')[0];
  assert.deepEqual(queries,["King Fahd"]);
  assert.equal(map.props.zoom,17);
  assert.deepEqual(map.props.pin,{lat:match.lat,long:match.long});
  assert.equal(nodes(tree,node=>node.props.name==='address')[0].props.value,match.label);
 }finally{h.dispose();}
});

test("reverse lookup sends the site language and retains the selected pin", async () => {
 const originalFetch = globalThis.fetch;
 const calls = [];
 let locale = "en";
 const api = load("src/app/[locale]/cart/actions.ts", {
   "next-intl/server": { getLocale: async () => locale },
   "next/navigation": { unstable_rethrow: () => {} },
   "@/lib/cart/availability-errors": availabilityErrors,
   "@/lib/api/d4h/cart": { CartError: class extends Error {} },
   "@/lib/api/d4h/v2": { D4hV2Error: class extends Error {} },
   "@/lib/auth/session": { requireSession: async () => {}, readD4hSession: async () => ({ access_token: "test-token" }) },
 });
 globalThis.fetch = async (url, options) => {
   const language = url.searchParams.get("language");
   calls.push(language);
   assert.equal(url.pathname.endsWith("/geocoder/reverse"), true);
   assert.equal(url.searchParams.get("lat"), "24.7136");
   assert.equal(url.searchParams.get("lon"), "46.6753");
   assert.equal(options.headers.Authorization, "Bearer test-token");
   return Response.json({ lat: "24.71", lon: "46.67", display_name: language === "ar" ? "الرياض" : "Riyadh" });
 };
 try {
   for (locale of ["en", "ar"]) {
     const result = await api.lookupCartAddressAction({ lat: 24.7136, long: 46.6753 });
     assert.deepEqual(result, { ok: true, value: [{
       lat: 24.7136, long: 46.6753, label: locale === "ar" ? "الرياض" : "Riyadh", needsPin: false,
     }] });
   }
   assert.deepEqual(calls, ["en", "ar"]);
 } finally {
   globalThis.fetch = originalFetch;
 }
});

test("the checkout page passes only a browser-safe Mapbox token from the server environment",async()=>{
 const key="NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN";
 const previous=process.env[key];
 const Page=load("src/app/[locale]/cart/page.tsx",{
  "@/lib/auth/session":{readSession:async()=>({session:{access_expires_at:"2099-01-01"},user:{id:"patient"}})},
  "@/lib/cart/copy":copy,
  "../dashboard/wallet/balance":{loadWalletBalance:async()=>null},
  "./CartView":{default:()=>null},
 }).default;
 const props={params:Promise.resolve({locale:"en"})};
 try{
  process.env[key]="pk.test-token";
  assert.equal((await Page(props)).props.mapboxToken,"pk.test-token");
  process.env[key]="sk.test-token";
  assert.equal((await Page(props)).props.mapboxToken,undefined);
 }finally{
  if(previous===undefined)delete process.env[key];else process.env[key]=previous;
 }
});

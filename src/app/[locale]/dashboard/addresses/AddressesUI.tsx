"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Archive, CheckCircle2, MapPin, MapPinned, Pencil, Plus, X } from "lucide-react";
import VisitAddressForm from "@/components/cart/VisitAddressForm";
import { addressLocationState, legacyPinLabel } from "@/lib/cart/address-location";
import type { Address } from "@/lib/api/patient-dashboard";
import Form from "../_patient/Form";
import s from "./addresses.module.css";

export function AddressesLayout({ ar, children }: { ar: boolean; children: ReactNode }) {
 return <div className={s.page}>
   <header className={s.hero}>
     <span className={s.heroIcon} aria-hidden="true"><MapPinned size={26}/></span>
     <div>
       <h1>{ar ? "العناوين المحفوظة" : "Saved addresses"}</h1>
       <p>{ar ? "أدر عناوين زياراتك المنزلية." : "Manage the places where you receive home visits."}</p>
     </div>
   </header>
   {children}
 </div>;
}

export default function AddressesUI({ rows, ar, mapboxToken }: { rows: Address[]; ar: boolean; mapboxToken?: string }) {
 const router = useRouter();
 const [refreshing, startRefresh] = useTransition();
 const [editingId, setEditingId] = useState<number | null>(null);
 const [editorVersion, setEditorVersion] = useState(0);
 const [busy, setBusy] = useState(false);
 const [notice, setNotice] = useState("");
 const heading = useRef<HTMLHeadingElement>(null);
 const editing = rows.find(row => row.id === editingId);
 const t = (en: string, arabic: string) => ar ? arabic : en;
 const disabled = busy || refreshing;

 function openEditor(id: number | null) {
   setEditingId(id);
   setEditorVersion(version => version + 1);
   setNotice("");
   heading.current?.focus();
 }

 return <div className={s.workspace}>
   <section id="add-address" className={s.editor} aria-labelledby="address-editor-title">
     <div className={s.sectionHead}>
       <div>
         <h2 id="address-editor-title" ref={heading} tabIndex={-1}>
           {editing ? t("Edit address", "تعديل العنوان") : t("Add an address", "إضافة عنوان")}
         </h2>
         <p>{t("Search for your address, choose a pin, or use your current location.", "ابحث عن عنوانك أو حدّد موقعه على الخريطة أو استخدم موقعك الحالي.")}</p>
       </div>
       {editing && <button type="button" className={s.secondary} disabled={disabled} onClick={() => openEditor(null)}>
         <X size={15} aria-hidden="true"/>{t("Cancel", "إلغاء")}
       </button>}
     </div>
     {notice && <p className={s.notice} role="status"><CheckCircle2 size={17} aria-hidden="true"/>{notice}</p>}
     <VisitAddressForm
       key={editingId + ":" + editorVersion}
       locale={ar ? "ar" : "en"}
       mapboxToken={mapboxToken}
       initialMode={mapboxToken ? "map" : "text"}
       hideCoordinates
       editing={editing ? {
         id: editing.id,
         label: editing.address,
         legacyPin: addressLocationState(editing) === "coordinates-present" ? {
           lat: Number(editing.latitude ?? editing.lat),
           long: Number(editing.longitude ?? editing.long),
         } : undefined,
       } : undefined}
       disabled={refreshing}
       onBusyChange={setBusy}
       onSaved={() => {
         setEditingId(null);
         setEditorVersion(version => version + 1);
         setNotice(t("Address saved.", "تم حفظ العنوان."));
         startRefresh(() => router.refresh());
       }}
     />
   </section>
   <section className={s.library} aria-labelledby="saved-locations-title">
     <div className={s.libraryHead}>
       <h2 id="saved-locations-title">{t("Saved locations", "المواقع المحفوظة")}</h2>
       <span className={s.count}>{new Intl.NumberFormat(ar ? "ar-SA" : "en").format(rows.length)}</span>
     </div>
     {rows.length ? <div className={s.list}>{rows.map(row => {
       const hasPin = addressLocationState(row) === "coordinates-present";
       const selected = editingId === row.id;
       return <article key={row.id} className={s.addressCard} data-editing={selected || undefined}>
         <div className={s.addressHeading}>
           <span className={s.pin} aria-hidden="true"><MapPin size={20}/></span>
           <div>
             <h3>{legacyPinLabel(row.address) ? t("Saved map pin", "موقع محفوظ على الخريطة") : row.address}</h3>
             <p className={s.pinStatus} data-pinned={hasPin || undefined}>
               {hasPin ? t("Pin saved", "الموقع محدد") : t("Set a map pin", "حدّد موقع العنوان")}
             </p>
           </div>
         </div>
         <div className={s.cardActions}>
           <button type="button" className={s.secondary} aria-pressed={selected} disabled={disabled} onClick={() => openEditor(row.id)}>
             <Pencil size={15} aria-hidden="true"/>{t("Edit address", "تعديل العنوان")}
           </button>
           <div className={s.archive}>
             <Archive size={15} aria-hidden="true"/>
             <Form op="address-delete" source="d4h" id={row.id} label={t("Archive address", "أرشفة العنوان")}/>
           </div>
         </div>
       </article>;
     })}</div> : <div className={s.empty}>
       <MapPin size={24} aria-hidden="true"/>
       <p>{t("You don’t have any saved addresses yet.", "لا توجد عناوين محفوظة بعد.")}</p>
       <button type="button" className={s.secondary} disabled={disabled} onClick={() => openEditor(null)}>
         <Plus size={15} aria-hidden="true"/>{t("Add an address", "إضافة عنوان")}
       </button>
     </div>}
   </section>
 </div>;
}

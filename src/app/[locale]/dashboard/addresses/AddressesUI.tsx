"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, MapPin, MapPinned, Pencil, Plus, Trash2, X } from "lucide-react";
import VisitAddressForm from "@/components/cart/VisitAddressForm";
import { addressLocationState, legacyPinLabel } from "@/lib/cart/address-location";
import type { Address } from "@/lib/api/patient-dashboard";
import { mutate } from "../_patient/actions";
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
 const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
 const deleting = useRef(false);
 const [pendingRemoval, setPendingRemoval] = useState<Address | null>(null);
 const deleteDialog = useRef<HTMLDialogElement>(null);
 const cancelDelete = useRef<HTMLButtonElement>(null);
 useEffect(() => {
   const dialog = deleteDialog.current;
   if (pendingRemoval && dialog && !dialog.open) {
     dialog.showModal();
     cancelDelete.current?.focus();
   }
 }, [pendingRemoval]);
 useEffect(() => {
   if (!notice || notice.error) return;
   const timer = window.setTimeout(() => setNotice(null), 4500);
   return () => window.clearTimeout(timer);
 }, [notice]);
 const heading = useRef<HTMLHeadingElement>(null);
 const editing = rows.find(row => row.id === editingId);
 const t = (en: string, arabic: string) => ar ? arabic : en;
 const disabled = busy || refreshing;

 function openEditor(id: number | null) {
   setEditingId(id);
   setEditorVersion(version => version + 1);
   setNotice(null);
   heading.current?.focus();
 }

 function removeAddress(id: number) {
   if (disabled || deleting.current) return;
   deleteDialog.current?.close();
   setPendingRemoval(null);
   deleting.current = true;
   const fields = new FormData();
   fields.set("op", "address-delete");
   fields.set("source", "d4h");
   fields.set("id", String(id));
   startRefresh(async () => {
     try {
       const result = await mutate({ ok: false }, fields);
       if (!result.ok) {
         const text = result.uncertain
           ? t("Could not confirm removal. Check the saved addresses before trying again.", "تعذر تأكيد الحذف. تحقق من العناوين المحفوظة قبل المحاولة مجددًا.")
           : t("Could not remove the address. Please try again.", "تعذر حذف العنوان. حاول مرة أخرى.");
         setNotice({ text, error: true });
         if (result.uncertain) router.refresh();
         return;
       }
       if (editingId === id) {
         setEditingId(null);
         setEditorVersion(version => version + 1);
       }
       setNotice({ text: t("Address deleted.", "تم حذف العنوان.") });
       router.refresh();
     } catch {
       setNotice({ text: t("Could not confirm removal. Check the saved addresses before trying again.", "تعذر تأكيد الحذف. تحقق من العناوين المحفوظة قبل المحاولة مجددًا."), error: true });
       router.refresh();
     } finally {
       deleting.current = false;
     }
   });
 }

 return <div className={s.workspace}>
   <dialog ref={deleteDialog} className={s.deleteDialog} aria-labelledby="delete-address-title"
     aria-describedby="delete-address-description" onClose={() => setPendingRemoval(null)}>
     <span className={s.deleteDialogIcon}><Trash2 size={23} aria-hidden="true"/></span>
     <h2 id="delete-address-title">{t("Delete this address?", "هل تريد حذف هذا العنوان؟")}</h2>
     <p id="delete-address-description">{t("This address will be removed from your saved locations.", "سيُحذف هذا العنوان من مواقعك المحفوظة.")}</p>
     {pendingRemoval && <div className={s.deleteAddressPreview}>
       <MapPin size={16} aria-hidden="true"/>
       <bdi>{legacyPinLabel(pendingRemoval.address) ? t("Saved map pin", "موقع محفوظ على الخريطة") : pendingRemoval.address}</bdi>
     </div>}
     <div className={s.deleteDialogActions}>
       <button type="button" ref={cancelDelete} className={s.secondary} onClick={() => deleteDialog.current?.close()}>
         {t("Cancel", "إلغاء")}
       </button>
       <button type="button" className={s.confirmDelete} disabled={disabled || !pendingRemoval}
         onClick={() => { if (pendingRemoval) removeAddress(pendingRemoval.id); }}>
         {t("Delete address", "حذف العنوان")}
       </button>
     </div>
   </dialog>
   {notice && <div className={s.toast} data-error={notice.error || undefined}>
     <div className={s.toastMessage} role={notice.error ? "alert" : "status"}>
       {notice.error ? <AlertCircle size={21} aria-hidden="true"/> : <CheckCircle2 size={21} aria-hidden="true"/>}
       <span>{notice.text}</span>
     </div>
     <button type="button" className={s.toastClose} onClick={() => setNotice(null)} aria-label={t("Dismiss notification", "إغلاق الإشعار")}>
       <X size={17} aria-hidden="true"/>
     </button>
   </div>}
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
         setNotice({ text: editing ? t("Address updated.", "تم تحديث العنوان.") : t("Address saved.", "تم حفظ العنوان.") });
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
           <button type="button" className={s.iconButton} aria-pressed={selected} disabled={disabled}
             aria-label={t("Edit address", "تعديل العنوان")} title={t("Edit address", "تعديل العنوان")}
             onClick={() => openEditor(row.id)}>
             <Pencil size={17} aria-hidden="true"/>
           </button>
           <button type="button" className={s.deleteButton} aria-label={t("Delete address", "حذف العنوان")}
             title={t("Delete address", "حذف العنوان")} disabled={disabled} onClick={() => setPendingRemoval(row)}>
             <Trash2 size={18} aria-hidden="true"/>
           </button>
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

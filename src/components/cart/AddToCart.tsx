"use client";

import { Link } from "@/i18n/navigation";
import { useId, useRef, useState } from "react";
import { ArrowRight, Check, Minus, Plus, ShoppingCart } from "lucide-react";
import { useLocale } from "next-intl";
import { useServiceCart, setCartQuantity } from "./store";
import { cartCopy } from "@/lib/cart/copy";
import { CART_ITEMS_PATH, CART_LIMIT, QUANTITY_LIMIT, itemKey, moneyHalalas, type CartItem } from "@/lib/cart/model";
import type { CatalogService } from "@/lib/api/d4h/catalog";
import styles from "./Cart.module.css";

export default function AddToCart({ service }: { service: CatalogService }) {
  const locale = useLocale(), ar = locale === "ar", t = cartCopy(locale), cart = useServiceCart();
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const quantityButton = useRef<HTMLButtonElement>(null);
  const titleId = useId(), descriptionId = useId();
  const product = service.itemType === "package" ? { packageId: service.id } : { serviceId: service.id };
  const item: CartItem = {
    ...product, quantity: 1, name: service.name, nameAr: service.name_ar,
    unitHalalas: service.price?.currency === "SAR" ? moneyHalalas(service.price.final) : null,
  };
  const quantity = cart.items.find(row => itemKey(row) === itemKey(item))?.quantity ?? 0;
  const serviceName = ar ? service.name_ar || service.name : service.name;

  function update(next: number) {
    setError("");
    if (!quantity && cart.items.length >= CART_LIMIT) { setError(t.CART_FULL); return; }
    if (!setCartQuantity(item, next)) { setError(t.storage); return; }
    if (quantity === 0 && next === 1) dialog.current?.showModal();
  }

  if (!service.special) return <Link className={styles.addButton} href={service.provider
    ? `/provider/${service.provider.id}/book?service_id=${service.id}`
    : `/provider?service_id=${service.id}`}>{ar ? "احجز الخدمة" : "Book service"}</Link>;

  return <div className={styles.addControl}>
    {quantity ? <div className={styles.quantity} aria-label={t.quantity}>
      <button type="button" onClick={() => update(quantity - 1)} aria-label={quantity === 1 ? t.remove : t.quantity + " -1"}><Minus size={14}/></button>
      <output aria-live="polite">{quantity}</output>
      <button ref={quantityButton} type="button" disabled={quantity >= QUANTITY_LIMIT} onClick={() => update(quantity + 1)} aria-label={t.quantity + " +1"}><Plus size={14}/></button>
    </div> : <button type="button" className={styles.addButton} onClick={() => update(1)}><ShoppingCart size={15} aria-hidden="true"/>{t.add}</button>}
    {error && <small className={styles.error} role="status">{error}</small>}

    <dialog ref={dialog} className={styles.addedDialog} aria-labelledby={titleId} aria-describedby={descriptionId}
      onClose={() => quantityButton.current?.focus({ preventScroll: true })}>
      <span className={styles.addedIcon}><Check size={26} aria-hidden="true"/></span>
      <h2 id={titleId}>{ar ? "تمت الإضافة إلى السلة" : "Added to your cart"}</h2>
      <p id={descriptionId} dir="auto">{serviceName}</p>
      <div className={styles.addedActions}>
        <Link href={CART_ITEMS_PATH} className={styles.primary}><ShoppingCart size={16} aria-hidden="true"/>{ar ? "عرض السلة" : "View cart"}</Link>
        <button type="button" className={styles.secondary} onClick={() => dialog.current?.close()}>
          {ar ? "العودة إلى الخدمات" : "Back to services"}<ArrowRight className={styles.addedArrow} size={15} aria-hidden="true"/>
        </button>
      </div>
    </dialog>
  </div>;
}

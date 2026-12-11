"use client";

import { Link } from "@/i18n/navigation";
import { useId, useRef, useState } from "react";
import { ArrowRight, Check, ShoppingCart } from "lucide-react";
import { useLocale } from "next-intl";
import { useServiceCart, setCartQuantity } from "./store";
import { cartCopy } from "@/lib/cart/copy";
import { CART_ITEMS_PATH, CART_LIMIT, itemKey, moneyHalalas, type CartItem } from "@/lib/cart/model";
import type { CatalogService } from "@/lib/api/d4h/catalog";
import styles from "./Cart.module.css";

export default function AddToCart({ service }: { service: CatalogService }) {
  const locale = useLocale(), ar = locale === "ar", t = cartCopy(locale), cart = useServiceCart();
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const viewCartLink = useRef<HTMLAnchorElement>(null);
  const titleId = useId(), descriptionId = useId();
  const product = service.itemType === "package" ? { packageId: service.id } : { serviceId: service.id };
  const item: CartItem = {
    ...product, quantity: 1, name: service.name, nameAr: service.name_ar,
    unitHalalas: service.price?.currency === "SAR" ? moneyHalalas(service.price.final) : null,
  };
  const added = cart.items.some(row => itemKey(row) === itemKey(item));
  const viewCart = ar ? "عرض السلة" : "View cart";
  const serviceName = ar ? service.name_ar || service.name : service.name;

  function add() {
    if (added) return;
    setError("");
    if (cart.items.length >= CART_LIMIT) { setError(t.CART_FULL); return; }
    if (!setCartQuantity(item, 1)) { setError(t.storage); return; }
    dialog.current?.showModal();
  }

  if (!service.special) return <Link className={styles.addButton} href={service.provider
    ? `/provider/${service.provider.id}/book?service_id=${service.id}`
    : `/provider?service_id=${service.id}`}>{ar ? "احجز الخدمة" : "Book service"}</Link>;

  return <div className={styles.addControl}>
    <div className={styles.serviceCartActions}>
      <button type="button" className={added ? styles.serviceAdded : styles.addButton} disabled={added} onClick={add}>
        {added ? <Check size={15} aria-hidden="true"/> : <ShoppingCart size={15} aria-hidden="true"/>}
        {added ? (ar ? "تمت الإضافة" : "Added") : t.add}
      </button>
      <Link ref={viewCartLink} href={CART_ITEMS_PATH} className={styles.serviceViewCart}>{viewCart}</Link>
    </div>
    {error && <small className={styles.error} role="status">{error}</small>}

    <dialog ref={dialog} className={styles.addedDialog} aria-labelledby={titleId} aria-describedby={descriptionId}
      onClose={() => viewCartLink.current?.focus({ preventScroll: true })}>
      <span className={styles.addedIcon}><Check size={26} aria-hidden="true"/></span>
      <h2 id={titleId}>{ar ? "تمت الإضافة إلى السلة" : "Added to your cart"}</h2>
      <p id={descriptionId} dir="auto">{serviceName}</p>
      <div className={styles.addedActions}>
        <Link href={CART_ITEMS_PATH} className={styles.primary}><ShoppingCart size={16} aria-hidden="true"/>{viewCart}</Link>
        <button type="button" className={styles.secondary} onClick={() => dialog.current?.close()}>
          {ar ? "العودة إلى الخدمات" : "Back to services"}<ArrowRight className={styles.addedArrow} size={15} aria-hidden="true"/>
        </button>
      </div>
    </dialog>
  </div>;
}

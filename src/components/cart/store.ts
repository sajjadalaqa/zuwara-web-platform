"use client";
import { useMemo, useSyncExternalStore } from "react";
import { CART_ITEM_TTL_MS, CART_KEY, readCart, changeQuantity, removeBooked, type CartItem, type CartSelection, type CartState } from "@/lib/cart/model";

const EVENT = "zuwara-service-cart-change";
const EMPTY = '{"items":[],"completed":[]}';
const listeners = new Set<() => void>();
let expiryTimer: number | undefined;

function rawCart() {
  try { return window.localStorage.getItem(CART_KEY) || EMPTY; }
  catch { return EMPTY; }
}

function snapshot() {
  return JSON.stringify(readCart(rawCart()));
}

function refresh() {
  window.clearTimeout(expiryTimer);
  const raw = rawCart();
  const now = Date.now();
  const state = readCart(raw, now);
  // Older carts have no timestamp. Start their 24-hour window on first use.
  const items = state.items.map(item => ({ ...item, addedAt: item.addedAt ?? now }));
  const normalized = JSON.stringify({ ...state, items });
  if (normalized !== raw) {
    try { window.localStorage.setItem(CART_KEY, normalized); } catch { /* Read-only storage still allows rendering. */ }
  }
  const expiry = Math.min(...items.map(item => item.addedAt + CART_ITEM_TTL_MS));
  if (Number.isFinite(expiry)) expiryTimer = window.setTimeout(refresh, Math.min(CART_ITEM_TTL_MS, Math.max(0, expiry - Date.now())));
  listeners.forEach(listener => listener());
}

function onStorage(event: StorageEvent) {
  if (event.key === CART_KEY || event.key === null) refresh();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    window.addEventListener("storage", onStorage);
    window.addEventListener(EVENT, refresh);
    window.addEventListener("focus", refresh);
    refresh();
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(EVENT, refresh);
    window.removeEventListener("focus", refresh);
    window.clearTimeout(expiryTimer);
  };
}

function save(update: (state: CartState) => CartState): boolean {
  try {
    const next = update(readCart(rawCart()));
    window.localStorage.setItem(CART_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(EVENT));
    return true;
  } catch { return false; }
}

export function setCartQuantity(item: CartItem, quantity: number) { return save(state => changeQuantity(state, item, quantity)); }
export function completeCart(groupId: string, lines: CartSelection[]) { return save(state => removeBooked(state, groupId, lines)); }
export function useServiceCart() { const raw = useSyncExternalStore(subscribe, snapshot, () => EMPTY); return useMemo(() => readCart(raw), [raw]); }
export function useCartReady() { return useSyncExternalStore(() => () => {}, () => true, () => false); }

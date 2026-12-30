"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Smartphone, QrCode, X } from "lucide-react";
import { APP_STORE_URL, GOOGLE_PLAY_URL } from "@/data/site";
import s from "./AppDownloadCard.module.css";

const PROMPT_SEEN = "zuwara-app-download-prompt-seen";
let promptShown = false;

export default function AppDownloadCard({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const title = ar ? "حمّل تطبيق زوارة" : "Get the Zuwara app";
  const [minimized, setMinimized] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  const [qrFailed, setQrFailed] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const minimizeRef = useRef<HTMLButtonElement>(null);
  const downloadHref = `/api/app-download?lang=${ar ? "ar" : "en"}`;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const dialog = dialogRef.current;
      if (promptShown || !dialog?.showModal) return;
      try {
        if (window.sessionStorage.getItem(PROMPT_SEEN)) return;
      } catch {
        // The in-memory flag covers tabs that block session storage.
      }

      dialog.showModal();
      promptShown = true;
      try {
        window.sessionStorage.setItem(PROMPT_SEEN, "1");
      } catch {
        // The popup can still be dismissed when storage is unavailable.
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    // Match the breakpoints that hide .scan, including on device rotation.
    const hidden = window.matchMedia("(max-width: 700px), (max-height: 480px)");
    let active = true;
    const generate = () => {
      if (hidden.matches) return;
      hidden.removeEventListener("change", generate);
      const target = new URL(downloadHref, window.location.origin);
      void import("qrcode").then(module => module.toDataURL(target.href, {
        width: 328, margin: 4, errorCorrectionLevel: "M",
        color: { dark: "#281B35", light: "#FFFFFFFF" },
      })).then(value => { if (active) setQr(value); }).catch(() => { if (active) setQrFailed(true); });
    };
    hidden.addEventListener("change", generate);
    generate();
    return () => {
      active = false;
      hidden.removeEventListener("change", generate);
    };
  }, [downloadHref]);

  function changeMinimized(next: boolean) {
    setMinimized(next);
    window.requestAnimationFrame(() => {
      (next ? launcherRef : minimizeRef).current?.focus({ preventScroll: true });
    });
  }

  function downloadContent(popup: boolean) {
    const headingId = popup ? "app-download-dialog-title" : "home-app-download-title";
    return (
      <>
        <button
          ref={popup ? undefined : minimizeRef}
          type="button"
          className={s.close}
          onClick={popup ? () => dialogRef.current?.close() : () => changeMinimized(true)}
          aria-label={popup
            ? (ar ? "إغلاق نافذة تحميل التطبيق" : "Close app download popup")
            : (ar ? "تصغير بطاقة تحميل التطبيق" : "Minimize app download card")}
        >
          <X size={18} aria-hidden="true" />
        </button>
        <div className={s.heading}>
          <span className={s.icon}><Smartphone size={22} aria-hidden="true" /></span>
          <h2 id={headingId}>{title}</h2>
        </div>
        {popup && <p className={s.description}>{ar
          ? "احجز المواعيد وتابع رعايتك من تطبيق زوارة."
          : "Book appointments and manage your care from the Zuwara app."}</p>}
        {!qrFailed && (
          <div className={s.scan}>
            {qr
              ? <a href={downloadHref} aria-label={ar ? "فتح صفحة تحميل تطبيق زوارة" : "Open the Zuwara app download page"}>
                  <Image src={qr} width={164} height={164} unoptimized alt={ar ? "رمز تحميل تطبيق زوارة لأجهزة آيفون وأندرويد" : "QR code to download Zuwara on iPhone or Android"} />
                </a>
              : <span className={s.qrPlaceholder} aria-hidden="true"><QrCode size={42} /></span>}
            <p>{ar ? "امسح الرمز لتحميل التطبيق" : "Scan to download the app"}</p>
          </div>
        )}
        <div className={s.stores}>
          <a href={APP_STORE_URL} aria-label={ar ? "تحميل زوارة من آب ستور" : "Download Zuwara on the App Store"}>
            <Image src="/brand/download-app-store.svg" width={120} height={40} unoptimized alt="" />
          </a>
          <a className={s.googlePlay} href={GOOGLE_PLAY_URL} aria-label={ar ? "تحميل زوارة من جوجل بلاي" : "Download Zuwara on Google Play"}>
            <Image src={ar ? "/brand/download-google-play-ar.png" : "/brand/download-google-play.png"} width={646} height={250} unoptimized alt="" />
          </a>
        </div>
      </>
    );
  }

  return (
    <>
      <dialog
        ref={dialogRef}
        className={s.dialog}
        dir={ar ? "rtl" : "ltr"}
        aria-labelledby="app-download-dialog-title"
        onClick={event => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        onClose={() => (minimized ? launcherRef.current : minimizeRef.current)?.focus({ preventScroll: true })}
      >
        <div className={s.surface}>{downloadContent(true)}</div>
      </dialog>
      {minimized ? (
        <button ref={launcherRef} type="button" className={s.launcher} onClick={() => changeMinimized(false)}>
          <Smartphone size={18} aria-hidden="true" />{title}
        </button>
      ) : (
        <aside id="home-app-download" className={s.card} aria-labelledby="home-app-download-title" dir={ar ? "rtl" : "ltr"}>
          {downloadContent(false)}
        </aside>
      )}
    </>
  );
}

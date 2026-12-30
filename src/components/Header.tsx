"use client";
import { useUiText } from "@/i18n/use-ui-text";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore, type CSSProperties } from "react";
import { Icon } from "./Icon";
import styles from "./Header.module.css";
import CartButton from "./cart/CartButton";

const links = [
  ["home", "/"],
  ["services", "/home-services"],
  ["categories", "/categories"],
  ["consultants", "/healthcare"],
  ["therapy", "/therapy"],
  ["blogs", "/blog"],
  ["provider", "/provider"],
  ["contact", "/contact"],
] as const;

function GlobeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
    </svg>
  );
}

export function Header({ signedIn = false, sessionExpiresAt = 0 }: { signedIn?: boolean; sessionExpiresAt?: number }) {
  const subscribe = useCallback((onChange: () => void) => {
    const remaining = sessionExpiresAt - Date.now();
    const timer = remaining > 0 ? window.setTimeout(onChange, Math.min(remaining + 1, 2_147_483_647)) : undefined;
    window.addEventListener("focus", onChange);
    document.addEventListener("visibilitychange", onChange);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", onChange);
      document.removeEventListener("visibilitychange", onChange);
    };
  }, [sessionExpiresAt]);
  const activeSession = useSyncExternalStore(subscribe,
    () => signedIn && sessionExpiresAt > Date.now(),
    () => signedIn);

  const uiText = useUiText();
  const t = useTranslations("Header");
  const locale = useLocale();
  const router = useRouter();
  const otherLocale = locale === "ar" ? "en" : "ar";
  const pathname = usePathname();
  const switchLanguage = (event: React.MouseEvent<HTMLAnchorElement>) => {
    setOpen(false);
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    // Article and therapy slugs may differ between languages.
    const alternate = document.querySelector<HTMLLinkElement>(
      'link[rel="alternate"][hreflang="' + otherLocale + '-SA" i]',
    );
    const target = alternate ? new URL(alternate.href).pathname : "";
    const path = target === "/ar" || target === "/en" ? "/" : target.replace(/^\/ar\//, "/") || pathname;
    router.replace(path + window.location.search + window.location.hash, { locale: otherLocale });
  };
  const [open, setOpen] = useState(false);
  const [menuPath, setMenuPath] = useState(pathname);

  // Reset before rendering a new route, without a state-setting effect.
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  // Close the menu if the screen grows into the desktop layout
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1241px)");
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) setOpen(false);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return (
    <header className={styles.header}>
      {/* Dimmed page behind the open mobile menu; tap to close */}
      <div
        className={`${styles.backdrop} ${open ? styles.backdropOpen : ""}`}
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />

      <div className={`container ${styles.wrap}`}>
        <Link href="/" className={styles.brand} aria-label={t("homeAria")} onClick={() => setOpen(false)}>
          <Image src="/brand/zuwara-logo.png" alt="Zuwara" width={118} height={40} priority />
        </Link>

        <nav id="main-nav" className={`${styles.nav} ${open ? styles.navOpen : ""}`} aria-label={uiText("Main navigation")}>
          {/* Drawer header: title and close button (mobile menu only) */}
          <div className={styles.menuHead}>
            <p className={styles.menuTitle} aria-hidden="true">{t("menu")}</p>
            <button type="button" className={styles.closeBtn} onClick={() => setOpen(false)} aria-label={t("closeNav")}>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" focusable="false">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          {links.map(([key, href], index) => {
            const active = pathname === href || (href !== "/" && pathname.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className={active ? styles.active : ""}
                aria-current={active ? "page" : undefined}
                style={{ "--i": index } as CSSProperties}
              >
                {key === "therapy" ? (locale === "ar" ? "\u062c\u0644\u0633\u0627\u062a \u0627\u0644\u0639\u0644\u0627\u062c" : "Therapy Sessions") : t(`nav.${key}`)}
              </Link>
            );
          })}
<Link
  href={activeSession ? "/dashboard" : "/register-page"}
  className={styles.getStarted}
  onClick={() => setOpen(false)}
  style={{ "--i": links.length } as CSSProperties}
>
  {t(activeSession ? "nav.dashboard" : "nav.getStarted")}
</Link>
          {/* Inside the mobile menu only */}
          <div className={styles.mobileActions}>
            <Link href="/healthcare/consultants" className={styles.mobileCta} onClick={() => setOpen(false)}>
              {t("book")}
            </Link>
            <Link href="/login-page" className={styles.mobileSignIn} onClick={() => setOpen(false)}>
              {t("signIn")}
            </Link>
            <Link
              href={pathname}
              locale={otherLocale}
              className={styles.mobileLang}
              lang={otherLocale}
              hrefLang={otherLocale}
              onClick={switchLanguage}
            >
              <GlobeIcon />
              <span>{t("switchLong")}</span>
            </Link>
          </div>
        </nav>

        <div className={styles.actions}>
          <CartButton />
          {/* In the top bar on desktop and tablet, hidden on phones (it is in the menu there) */}
          <Link
            href={pathname}
            locale={otherLocale}
            className={styles.langPill}
            lang={otherLocale}
            hrefLang={otherLocale}
            aria-label={t("switchAria")}
            onClick={switchLanguage}
          >
            <GlobeIcon />
            <span>{t("switchShort")}</span>
          </Link>

          <Link href="/healthcare/consultants" className={styles.cta} onClick={() => setOpen(false)}>{t("book")}</Link>

          <button
            type="button"
            className={styles.menuBtn}
            onClick={() => setOpen(!open)}
            aria-label={open ? t("closeNav") : t("openNav")}
            aria-expanded={open}
            aria-controls="main-nav"
          >
            <Icon name={open ? "x" : "menu"} />
          </button>
        </div>
      </div>
    </header>
  );
}
"use client";

import Image from "next/image";
import type { HeroSlide } from "@/data/hero-slides";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { UnifiedDiscovery } from "./UnifiedDiscovery";
import searchStyles from "@/app/home-hero.module.css";
import styles from "./HeroSlider.module.css";

const SLIDE_DURATION = 6000;

// Crop the baked-in canvas on these existing uploads. New uploads use the normal 8:3 fit.
const paddedBanners = [
  { directory: "503", width: 1881, height: 836, top: 152, bottom: 678 },
  { directory: "502", width: 1882, height: 836, top: 10, bottom: 824 },
];

const copy = {
  en: {
    section: "Healthcare and home services",
    srTitle: "Zuwara online consultations and home services",
    carousel: "Explore Zuwara",
    chooseSlide: "Choose a slide",
    showSlide: "Show slide",
    slideOf: "of",
    helpTitle: "What can we help you with?",
    helpSub: "Choose a service to get started.",
  },
  ar: {
    section: "الرعاية الصحية والخدمات المنزلية",
    srTitle: "زوارة للاستشارات عن بُعد والخدمات المنزلية",
    carousel: "استكشف زوارة",
    chooseSlide: "اختر شريحة",
    showSlide: "عرض الشريحة",
    slideOf: "من",
    helpTitle: "كيف يمكننا مساعدتك؟",
    helpSub: "اختر خدمة للبدء.",
  },
};

function subscribeToMotionPreference(callback: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

export function HeroSlider({ slides }: { slides: HeroSlide[] }) {
  const params = useParams<{ locale?: string }>();
  const isAr = params?.locale === "ar";
  const t = isAr ? copy.ar : copy.en;
  const prefix = isAr ? "/ar" : "";
  const lang = isAr ? "ar" : "en";

  const [failedOptimizations, setFailedOptimizations] = useState<Set<string>>(() => new Set());
  const [active, setActive] = useState(0);
  const slideCount = slides.length;
  const activeIndex = slideCount ? active % slideCount : 0;
  const reducedMotion = useSyncExternalStore(
    subscribeToMotionPreference,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false
  );

  useEffect(() => {
    if (reducedMotion || slideCount < 2) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(timer);
      if (!document.hidden) {
        timer = setTimeout(() => setActive((c) => (c + 1) % slideCount), SLIDE_DURATION);
      }
    };
    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [active, reducedMotion, slideCount]);

  return (
    <section className={`${searchStyles.hero} ${styles.hero}`} aria-label={t.section}>
      <h1 className={styles.srOnly}>{t.srTitle}</h1>
      <div className="container">
        {slideCount > 0 && <div role="region" aria-roledescription="carousel" aria-label={t.carousel}>
          <div className={styles.stage} aria-live={reducedMotion ? "polite" : "off"}>
            {slides.map((slide, index) => {
              const current = activeIndex === index;
              const key = slide.id ?? slide.image;
              const props = {
                className: `${styles.slide} ${current ? styles.active : ""}`,
                role: "group" as const,
                "aria-roledescription": "slide",
                "aria-label": `${index + 1} ${t.slideOf} ${slides.length}: ${slide.label[lang]}`,
                "aria-hidden": !current,
                inert: !current,
              };
              const crop = paddedBanners.find(({ directory }) =>
                slide.image.startsWith(`https://dashboardvisit.zuwara.sa/storage/${directory}/ChatGPT-Image-10-`)
              );
              const useOriginal = failedOptimizations.has(slide.image);
              const banner = (
                <Image
                  src={slide.image}
                  alt={slide.alt[lang]}
                  fill
                  sizes="(max-width: 1288px) 100vw, 1240px"
                  preload={index === 0 && !useOriginal}
                  fetchPriority={index === 0 ? undefined : "low"}
                  unoptimized={useOriginal}
                  onError={useOriginal ? undefined : () => {
                    setFailedOptimizations(previous => new Set(previous).add(slide.image));
                  }}
                  className={styles.img}
                  style={crop ? {
                    objectFit: "fill",
                    transformOrigin: "top left",
                    transform: `translate(${-1400 / (crop.width - 28)}%, ${-crop.top / (crop.bottom - crop.top) * 100}%) scale(${crop.width / (crop.width - 28)}, ${crop.height / (crop.bottom - crop.top)})`,
                  } : { objectPosition: slide.position ?? "center", objectFit: slide.fit ?? "cover" }}
                />
              );
              return slide.href
                ? <Link key={key} href={`${prefix}${slide.href}`} tabIndex={current ? 0 : -1} {...props}>{banner}</Link>
                : <div key={key} {...props}>{banner}</div>;
            })}
          </div>

          {slideCount > 1 && <div className={styles.controls}>
            <div className={styles.dots} aria-label={t.chooseSlide}>
              {slides.map((slide, index) => (
                <button
                  key={slide.id ?? slide.image}
                  type="button"
                  aria-label={`${t.showSlide} ${index + 1}: ${slide.label[lang]}`}
                  aria-current={activeIndex === index ? "true" : undefined}
                  onClick={() => setActive(index)}
                >
                  <span />
                </button>
              ))}
            </div>
          </div>}
        </div>}

        <div className={styles.searchArea}>
          <div className={styles.searchHeading}>
            <strong>{t.helpTitle}</strong>
            <span>{t.helpSub}</span>
          </div>
          <UnifiedDiscovery />
        </div>
      </div>
    </section>
  );
}
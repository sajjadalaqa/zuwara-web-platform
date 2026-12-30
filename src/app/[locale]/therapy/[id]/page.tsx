import { pageAlternates, publicMetadata } from "@/lib/seo";
import { cache } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { ArrowLeft, ArrowUpRight, ChevronDown, Clock3, Flag, Layers3, Target, Video } from "lucide-react";
import { therapySlug } from "@/lib/api/zuwara/slugs";
import type { Bilingual } from "@/lib/api/zuwara/care";
import { publicTherapyPlan } from "@/lib/therapy/public-plans";
import s from "./plan.module.css";

type Props = { params: Promise<{ id: string }> };
const getPlan = cache(publicTherapyPlan);

function readSegment(segment: string) {
  try {
    return decodeURIComponent(segment).normalize("NFC");
  } catch {
    return "";
  }
}

function planId(segment: string) {
  return /^(?:[a-z0-9\u0600-\u06ff-]+-)?([1-9]\d{0,9})$/.exec(segment)?.[1];
}

export async function generateMetadata({ params }: Props) {
  const id = planId(readSegment((await params).id));
  if (!id) return {};
  const locale = await getLocale();
  const plan = await getPlan(id, locale).catch(() => null);
  if (!plan) return { robots: { index: false } };
  const path = (title: string) => "/therapy/" + therapySlug(title, plan.id);
  const en = plan.title?.en || plan.title?.ar || "";
  const ar = plan.title?.ar || en;
  return publicMetadata(locale, pageAlternates(locale, path(en), path(ar)), locale === "ar" ? ar : en,
    locale === "ar" ? "تعرّف على تفاصيل " + ar + " والجلسات المتاحة وكيفية اختيار موعد يناسبك."
      : "Explore " + en + ", review the sessions and find an available time for your appointment.");
}

export default async function TherapyPlanPage({ params }: Props) {
  const segment = readSegment((await params).id);
  const id = planId(segment);
  if (!id) notFound();

  const locale = await getLocale();
  const ar = locale === "ar";
  const copy = (en: string, arabic: string) => ar ? arabic : en;
  const localize = (value?: Bilingual | null) => value?.[ar ? "ar" : "en"] || value?.en || value?.ar || "";
  const catalog = ar ? "/ar/therapy" : "/therapy";
  const availability = catalog + "/" + id + "/availability";
  const plan = await getPlan(id, locale).catch(() => undefined);
  if (plan === null) notFound();

  const back = (
    <Link href={catalog} className={s.back}>
      <ArrowLeft size={17} aria-hidden="true" />
      {copy("All therapy plans", "جميع الخطط العلاجية")}
    </Link>
  );

  if (!plan) {
    return (
      <div className={s.page} dir={ar ? "rtl" : "ltr"}>
        <div className={s.shell}>
          {back}
          <section className={s.panel}>
            <h1>{copy("This plan is temporarily unavailable", "هذه الخطة غير متاحة مؤقتًا")}</h1>
            <p>{copy("Please try again shortly.", "يرجى المحاولة مرة أخرى بعد قليل.")}</p>
          </section>
        </div>
      </div>
    );
  }

  const slug = therapySlug(localize(plan.title), plan.id);
  if (segment !== slug.normalize("NFC")) redirect(`${catalog}/${slug}`);

  const number = new Intl.NumberFormat(ar ? "ar-SA" : "en-SA");
  const money = new Intl.NumberFormat(ar ? "ar-SA" : "en-SA", { style: "currency", currency: "SAR" });
  const durations = plan.durations ?? [];
  const book = copy("Check availability", "تحقق من التوافر");
  const sections = [
    { title: copy("Plan goals", "أهداف الخطة"), items: plan.goals, Icon: Target },
    { title: copy("Therapy milestones", "مراحل العلاج"), items: plan.milestones, Icon: Flag },
  ];

  return (
    <div className={s.page} dir={ar ? "rtl" : "ltr"}>
      <div className={s.shell}>
        {back}
        <header className={s.hero}>
          <div className={s.intro}>
            <span className={s.format}><Video size={17} aria-hidden="true" />{copy("Online therapy", "علاج عن بُعد")}</span>
            <h1>{localize(plan.title)}</h1>
            {localize(plan.description) && <p>{localize(plan.description)}</p>}
            <Link href={availability} className={s.book}>{book}<ArrowUpRight size={18} aria-hidden="true" /></Link>
          </div>
        </header>
        <div className={s.layout}>
          <div className={s.content}>
            {sections.map(({ title, items, Icon }) => items?.length ? (
              <section className={s.panel} key={title}>
                <h2><Icon size={23} aria-hidden="true" />{title}</h2>
                <ul className={s.steps}>
                  {items.map(item => (
                    <li key={item.id}>
                      <h3>{localize(item.title)}</h3>
                      {localize(item.description) && <p>{localize(item.description)}</p>}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null)}
            {!!plan.faqs?.length && (
              <section className={s.panel}>
                <h2>{copy("Frequently asked questions", "الأسئلة الشائعة")}</h2>
                <div className={s.faqs}>
                  {plan.faqs.map(faq => (
                    <details key={faq.id}>
                      <summary>{localize(faq.question)}<ChevronDown size={18} aria-hidden="true" /></summary>
                      <p>{localize(faq.answer)}</p>
                    </details>
                  ))}
                </div>
              </section>
            )}
          </div>
          <aside className={s.booking} aria-labelledby="session-options">
            <h2 id="session-options">{copy("Session options", "خيارات الجلسات")}</h2>
            <div className={s.sessionCount}>
              <Layers3 size={22} aria-hidden="true" />
              <span>{copy("Sessions in this plan", "عدد الجلسات في الخطة")}</span>
              <strong>{number.format(plan.total_sessions)}</strong>
            </div>
            {!!plan.recommended_session_count && (
              <div className={s.sessionCount}>
                <span>{copy("Recommended sessions", "عدد الجلسات الموصى به")}</span>
                <strong>{number.format(plan.recommended_session_count)}</strong>
              </div>
            )}
            {!!durations.length && (
              <>
                <h3>{copy("Price per session", "السعر لكل جلسة")}</h3>
                <ul className={s.prices}>
                  {durations.map(duration => (
                    <li key={duration.duration_minutes}>
                      <span><Clock3 size={16} aria-hidden="true" />{number.format(duration.duration_minutes)} {copy("min", "دقيقة")}</span>
                      <strong>{money.format(duration.price_per_session_halalas / 100)}</strong>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <Link href={availability} className={s.book}>{book}<ArrowUpRight size={18} aria-hidden="true" /></Link>
            <p>{copy("Sign in to choose a consultant and session times.", "سجّل الدخول لاختيار الاستشاري ومواعيد الجلسات.")}</p>
          </aside>
        </div>
      </div>
    </div>
  );
}

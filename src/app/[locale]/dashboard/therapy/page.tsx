import { searchTherapyPlans, therapyQuery, TherapySearch, TherapyPlanImage } from "@/lib/therapy/catalog";
import { getUiText } from "@/i18n/server-ui-text";
import Link from "next/link";
import { getLocale } from "next-intl/server";
import {
  ArrowDown, ArrowUpRight, Check, ChevronLeft, ChevronRight,
  CloudSun, Compass, Flower2, HeartHandshake, Layers3, Leaf,
  Mountain, ShieldCheck, Sparkles, Sprout, Sunrise, UsersRound, Waves,
} from "lucide-react";
import { careList, type Plan } from "@/lib/api/zuwara/care";
import { bilingual } from "../_care/ui";
import s from "./therapy.module.css";

const themes = [
  [/grief|loss/, HeartHandshake], [/self.esteem|confidence/, Sunrise], [/relationship|family/, UsersRound],
  [/phobia|avoidance/, Compass], [/health anxiety/, ShieldCheck], [/anger|emotion/, Waves], [/burnout|work/, Leaf],
  [/trauma|post.traumatic/, Mountain], [/social anxiety/, CloudSun], [/obsessive|compulsive/, Sparkles], [/stress|adjustment/, Sprout],
] as const;

export default async function TherapyPage({ searchParams }: { searchParams: Promise<{ page?: string; q?: string }> }) {
  const [uiText, locale, params] = await Promise.all([getUiText(), getLocale(), searchParams]);
  const ar = locale === "ar";
  const copy = (en: string, arabic: string) => ar ? arabic : en;
  const number = new Intl.NumberFormat(ar ? "ar-SA" : "en");
  const path = (ar ? "/ar" : "") + "/dashboard";
  const catalog = path + "/therapy";
  const search = therapyQuery(params.q);
  const data = await searchTherapyPlans((page) => careList<Plan>("/therapy-plans", page), Number(params.page) || 1, search);

  return (
    <div className={s.page} dir={ar ? "rtl" : "ltr"}>
      <header className={s.hero}>
        <div className={s.heroCopy}>
          <h1>{copy("Therapy plans", "خطط العلاج")}</h1>
          <p>{copy("Find support for what you’re going through. Choose a plan, then book sessions with your consultant at a pace that works for you.", "اعثر على الدعم المناسب لما تمر به. اختر خطة علاجية ثم احجز جلساتك مع الاستشاري بالوتيرة التي تناسبك.")}</p>
          <div className={s.heroActions}>
            {data.items.length > 0 && <a href="#therapy-plans" className={s.heroAction}>{uiText("Explore therapy plans")}<ArrowDown size={17} aria-hidden="true" /></a>}
            <Link className={`${s.heroAction} ${s.appointmentsAction}`} href={catalog + "/appointments"}>{copy("My therapy appointments", "مواعيد العلاج")}<ArrowUpRight size={16} aria-hidden="true" /></Link>
          </div>
        </div>
      </header>

      <section id="therapy-plans" className={s.catalog} aria-labelledby="therapy-plans-title">
        <div className={s.intro}>
          <h2 id="therapy-plans-title">{copy("Available plans", "الخطط المتاحة")}</h2>
          <span>{number.format(data.total)} {ar ? "خطة" : data.total === 1 ? "plan" : "plans"}</span>
        </div>
        <TherapySearch query={search} action={catalog} ar={ar} />
        {data.items.length ? (
          <div className={s.grid}>
            {data.items.map((plan, index) => {
              const title = bilingual(plan.title, ar);
              const description = plan.description && bilingual(plan.description, ar);
              const Icon = themes.find(([pattern]) => pattern.test((plan.title?.en || "").toLowerCase()))?.[1] ?? Flower2;
              return (
                <article className={s.card} data-tone={index % 4} key={plan.id}>
                  <TherapyPlanImage src={plan.image_url} />
                  <div className={s.cardTop}>
                    <span className={s.planIcon}><Icon size={26} strokeWidth={1.7} aria-hidden="true" /></span>
                    {(plan.sessions_recommended || plan.recommended_session_count) && (
                      <span className={s.badge}><Check size={14} aria-hidden="true" />{copy("Recommended sessions", "جلسات موصى بها")}{plan.recommended_session_count ? ` · ${number.format(plan.recommended_session_count)}` : ""}</span>
                    )}
                  </div>
                  <div className={s.cardBody}>
                    <h3>{title}</h3>
                    {description && <p className={s.description}>{description}</p>}
                    <div className={s.sessions}>
                      <Layers3 size={17} aria-hidden="true" />
                      <strong>{number.format(plan.total_sessions)}</strong>
                      {copy("sessions", "جلسات")}
                    </div>
                    <Link className={s.action} href={catalog + "/" + plan.id} aria-label={copy("View plan and availability", "عرض الخطة والتوافر") + " — " + title}>
                      {copy("View plan & availability", "عرض الخطة والتوافر")}<ArrowUpRight size={17} aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className={s.empty}>
            <Flower2 size={32} aria-hidden="true" />
            <h3>{search ? copy("No therapy plans match your search", "لا توجد خطط علاجية تطابق بحثك") : copy("No plans available yet", "لا توجد خطط حاليًا")}</h3>
            <p>{search ? copy("Try another search term.", "جرّب كلمة بحث أخرى.") : copy("Available therapy plans will appear here.", "ستظهر الخطط العلاجية المتاحة هنا.")}</p>
          </div>
        )}
      </section>

      {(data.page > 1 || data.hasMore) && (
        <nav className={s.pagination} aria-label={copy("Therapy plan pages", "صفحات خطط العلاج")}>
          <div className={s.pageControls}>
            {data.page > 1 ? (
              <Link href={catalog + "?page=" + (data.page - 1)}><ChevronLeft size={16} aria-hidden="true" />{uiText("Previous")}</Link>
            ) : (
              <span aria-disabled="true"><ChevronLeft size={16} aria-hidden="true" />{uiText("Previous")}</span>
            )}
            <span className={s.currentPage} aria-current="page">{number.format(data.page)}</span>
            {data.hasMore ? (
              <Link href={catalog + "?page=" + (data.page + 1)}>{uiText("Next")}<ChevronRight size={16} aria-hidden="true" /></Link>
            ) : (
              <span aria-disabled="true">{uiText("Next")}<ChevronRight size={16} aria-hidden="true" /></span>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}

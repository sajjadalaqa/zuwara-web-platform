import { searchTherapyPlans, therapyQuery, TherapySearch, TherapyPlanImage } from "@/lib/therapy/catalog";
import {therapySlug} from "@/lib/api/zuwara/slugs";
import Link from "next/link";
import {getLocale} from "next-intl/server";
import {ArrowUpRight,Brain,CalendarDays,Check,ChevronLeft,ChevronRight,Flower2,HeartHandshake,Layers3,Leaf,LockKeyhole,Sparkles,Sunrise,Video,Waves} from "lucide-react";
import {readHeaderSession} from "@/lib/auth/session";
import {careList,type CarePage} from "@/lib/api/zuwara/care";
import {publicTherapyPlans,type PublicTherapyPlan} from "@/lib/therapy/public-plans";
import s from "./therapy.module.css";
import { pageAlternates } from "@/lib/seo";

export async function generateMetadata() {
  return { alternates: pageAlternates(await getLocale(), "/therapy"),title:"Therapy Sessions | Zuwara",description:"Explore Zuwara therapy plans and find a consultant and session times that work for you."};
}
async function authenticatedCatalog(page:number){
 const session=await readHeaderSession();
 if(!session.signedIn||session.sessionExpiresAt<=Date.now()+15000)return null;
 return careList<PublicTherapyPlan>("/therapy-plans",page);
}
export default async function PublicTherapyPage({searchParams}:{searchParams:Promise<{page?:string;q?:string}>}){
 const [locale,query]=await Promise.all([getLocale(),searchParams]),ar=locale==="ar",prefix=ar?"/ar":"";
 const copy=(en:string,arabic:string)=>ar?arabic:en;const requested=Number(query.page),page=Number.isSafeInteger(requested)&&requested>0?requested:1;
 const search = therapyQuery(query.q);
 let catalog:CarePage<PublicTherapyPlan>|null=null;
 try{catalog=await searchTherapyPlans(current => publicTherapyPlans(current,locale),page,search);}catch{/* Public discovery remains usable while the catalog endpoint is unavailable. */}
 if(!catalog) {
   const fallback = await authenticatedCatalog(search ? 1 : page);
   if (fallback) catalog = search
     ? await searchTherapyPlans(current => current === 1 ? Promise.resolve(fallback) : careList<PublicTherapyPlan>("/therapy-plans", current), page, search)
     : fallback;
 }
 const icons=[Flower2,HeartHandshake,Waves,Leaf,Sunrise,Brain];
 return <main className={s.page} dir={ar?"rtl":"ltr"}><div className={s.container}>
 <div className={s.breadcrumb}><Link href={prefix+"/"}>{copy("Home","\u0627\u0644\u0631\u0626\u064a\u0633\u064a\u0629")}</Link><span>/</span><span>{copy("Therapy sessions","\u062c\u0644\u0633\u0627\u062a \u0627\u0644\u0639\u0644\u0627\u062c")}</span></div>
 <header className={s.hero}><div className={s.heroCopy}><span className={s.eyebrow}><Sparkles size={15}/>{copy("A LITTLE SPACE FOR YOU","\u0645\u0633\u0627\u062d\u0629 \u0644\u0646\u0641\u0633\u0643")}</span><h1>{copy("Your wellbeing.","\u0639\u0627\u0641\u064a\u062a\u0643.")}<br/><span>{copy("One session at a time.","\u062e\u0637\u0648\u0629 \u0628\u062e\u0637\u0648\u0629.")}</span></h1><p>{copy("Explore therapy plans, find a consultant and choose session times that fit your life. Take your next step at your own pace.","\u0627\u0633\u062a\u0643\u0634\u0641 \u062e\u0637\u0637 \u0627\u0644\u0639\u0644\u0627\u062c\u060c \u0648\u0627\u062e\u062a\u0631 \u0627\u0633\u062a\u0634\u0627\u0631\u064a\u0643 \u0648\u0645\u0648\u0627\u0639\u064a\u062f \u062c\u0644\u0633\u0627\u062a\u0643 \u0628\u0645\u0627 \u064a\u0646\u0627\u0633\u0628\u0643.")}</p><a href="#therapy-plans" className={s.primary}>{copy("Explore therapy plans","\u0627\u0633\u062a\u0643\u0634\u0641 \u062e\u0637\u0637 \u0627\u0644\u0639\u0644\u0627\u062c")}<ArrowUpRight size={18}/></a><div className={s.heroNotes}><span><Video size={15}/>{copy("Online sessions","\u062c\u0644\u0633\u0627\u062a \u0639\u0646 \u0628\u064f\u0639\u062f")}</span><span><CalendarDays size={15}/>{copy("Choose your times","\u0627\u062e\u062a\u0631 \u0645\u0648\u0627\u0639\u064a\u062f\u0643")}</span></div></div>
 <div className={s.art} aria-hidden="true"><div className={s.orbit}/><div className={s.flower}><Flower2 size={58} strokeWidth={1.25}/></div></div></header>
 <section className={s.plans} id="therapy-plans" aria-labelledby="therapy-heading"><div className={s.sectionHeading}><div><span className={s.eyebrow}>{copy("FIND YOUR NEXT STEP","\u062e\u0637\u0648\u062a\u0643 \u0627\u0644\u062a\u0627\u0644\u064a\u0629")}</span><h2 id="therapy-heading">{copy("Therapy plans, made for your journey","\u062e\u0637\u0637 \u0639\u0644\u0627\u062c\u064a\u0629 \u0644\u0631\u062d\u0644\u062a\u0643")}</h2><p>{copy("Find the support that feels right for you.","\u0627\u062e\u062a\u0631 \u0627\u0644\u062f\u0639\u0645 \u0627\u0644\u0630\u064a \u064a\u0646\u0627\u0633\u0628\u0643.")}</p></div>{catalog&&<span className={s.count}>{catalog.total} {copy("plans to explore","\u062e\u0637\u0629")}</span>}</div>
 <TherapySearch query={search} action={prefix+"/therapy"} ar={ar} />
 {catalog?.items.length?<div className={s.grid}>{catalog.items.map((plan,index)=>{const Icon=icons[index%icons.length];return <article className={s.card} data-tone={index%4} key={plan.id}><TherapyPlanImage src={plan.image_url} /><div className={s.cardTop}><span className={s.planIcon}><Icon size={22} strokeWidth={1.5}/></span><span className={s.online}><Video size={13}/>{copy("Online","\u0639\u0646 \u0628\u064f\u0639\u062f")}</span></div><div className={s.cardBody}><h3>{plan.title[ar?"ar":"en"]||plan.title.en||plan.title.ar}</h3>{plan.description&&<p className={s.description}>{plan.description[ar?"ar":"en"]||plan.description.en||plan.description.ar}</p>}<div className={s.sessions}><Layers3 size={17}/><span>{copy("Sessions","\u0627\u0644\u062c\u0644\u0633\u0627\u062a")}</span><strong>{new Intl.NumberFormat(ar?"ar-SA":"en").format(plan.total_sessions)}</strong></div>{(plan.sessions_recommended || !!plan.recommended_session_count)&&<p className={s.recommended}><Check size={13}/>{copy("Recommended session count","\u0639\u062f\u062f \u0627\u0644\u062c\u0644\u0633\u0627\u062a \u0627\u0644\u0645\u0648\u0635\u0649 \u0628\u0647")}{plan.recommended_session_count ? ` · ${new Intl.NumberFormat(ar?"ar-SA":"en").format(plan.recommended_session_count)}` : ""}</p>}<div className={s.cardActions}><Link className={s.cardAction} href={prefix+"/therapy/"+therapySlug(plan.title[ar?"ar":"en"]||plan.title.en||plan.title.ar||"",plan.id)}>{copy("View plan details","عرض تفاصيل الخطة")}<ArrowUpRight size={17}/></Link><Link className={s.cardAction} href={prefix+"/therapy/"+plan.id+"/availability"}>{copy("Check availability","\u062a\u062d\u0642\u0642 \u0645\u0646 \u0627\u0644\u062a\u0648\u0627\u0641\u0631")}<ArrowUpRight size={17}/></Link></div></div></article>;})}</div>:<div className={s.empty} role="status"><Flower2 size={36}/><h3>{catalog&&search?copy("No therapy plans match your search","لا توجد خطط علاجية تطابق بحثك"):catalog?copy("No plans available yet","\u0644\u0627 \u062a\u0648\u062c\u062f \u062e\u0637\u0637 \u062d\u0627\u0644\u064a\u064b\u0627"):copy("Therapy plans are temporarily unavailable","\u0627\u0644\u062e\u0637\u0637 \u0627\u0644\u0639\u0644\u0627\u062c\u064a\u0629 \u063a\u064a\u0631 \u0645\u062a\u0627\u062d\u0629 \u0645\u0624\u0642\u062a\u064b\u0627")}</h3><p>{search && catalog ? copy("Try another search term.", "جرّب كلمة بحث أخرى.") : copy("Please check back shortly.","\u064a\u0631\u062c\u0649 \u0627\u0644\u0645\u062d\u0627\u0648\u0644\u0629 \u0644\u0627\u062d\u0642\u064b\u0627.")}</p></div>}
 {(catalog && (catalog.hasMore || catalog.page > 1)) && (
   <nav className={s.pagination} aria-label={copy("Therapy plan pages", "صفحات الخطط")}>
     {catalog.page > 1 ? (
       <Link className={s.pageControl} href={prefix + "/therapy?page=" + (catalog.page - 1) + "#therapy-plans"} rel="prev">
         <ChevronLeft size={17} aria-hidden="true" />{copy("Previous", "السابق")}
       </Link>
     ) : (
       <span className={s.pageControl} aria-disabled="true"><ChevronLeft size={17} aria-hidden="true" />{copy("Previous", "السابق")}</span>
     )}
     <span className={s.currentPage} aria-current="page">
       {copy("Page", "الصفحة")} {new Intl.NumberFormat(ar ? "ar-SA" : "en").format(catalog.page)}
     </span>
     {catalog.hasMore ? (
       <Link className={s.pageControl} href={prefix + "/therapy?page=" + (catalog.page + 1) + "#therapy-plans"} rel="next">
         {copy("Next", "التالي")}<ChevronRight size={17} aria-hidden="true" />
       </Link>
     ) : (
       <span className={s.pageControl} aria-disabled="true">{copy("Next", "التالي")}<ChevronRight size={17} aria-hidden="true" /></span>
     )}
   </nav>
 )}
 </section><aside className={s.signInNote}><span><LockKeyhole size={20}/></span><div><strong>{copy("Explore freely. Sign in when you are ready.","\u0627\u0633\u062a\u0643\u0634\u0641 \u0627\u0644\u062e\u0637\u0637 \u0648\u0633\u062c\u0644 \u0627\u0644\u062f\u062e\u0648\u0644 \u0639\u0646\u062f \u0627\u0644\u0627\u0633\u062a\u0639\u062f\u0627\u062f.")}</strong><p>{copy("We will ask you to sign in when you check availability, then take you straight to your selected plan.","\u0633\u0646\u0637\u0644\u0628 \u0645\u0646\u0643 \u062a\u0633\u062c\u064a\u0644 \u0627\u0644\u062f\u062e\u0648\u0644 \u0639\u0646\u062f \u0627\u0644\u062a\u062d\u0642\u0642 \u0645\u0646 \u0627\u0644\u062a\u0648\u0627\u0641\u0631\u060c \u062b\u0645 \u0646\u0646\u0642\u0644\u0643 \u0644\u062e\u0637\u062a\u0643 \u0627\u0644\u0645\u062e\u062a\u0627\u0631\u0629.")}</p></div></aside>
 </div></main>;
}

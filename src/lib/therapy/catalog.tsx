import { Search } from "lucide-react";
import { SafeImage } from "@/components/SafeImage";
import type { CarePage, Plan } from "@/lib/api/zuwara/care";
import s from "./catalog.module.css";

export function therapyQuery(value: unknown) {
  return typeof value === "string" ? value.trim().slice(0, 100) : "";
}

function normalize(value: string) {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").replace(/ـ/g, "").toLowerCase();
}

export async function searchTherapyPlans<T extends Pick<Plan, "id" | "title" | "description">>(
  fetchPage: (page: number) => Promise<CarePage<T>>,
  page: number,
  query: string,
): Promise<CarePage<T>> {
  if (!query) return fetchPage(page);

  const words = normalize(query).split(/\s+/).filter(Boolean);
  const seen = new Set<number>();
  const items: T[] = [];
  for (let current = 1; current <= 100; current++) {
    const result = await fetchPage(current);
    for (const plan of result.items) {
      if (seen.has(plan.id)) continue;
      seen.add(plan.id);
      const text = normalize([plan.title.en, plan.title.ar, plan.description?.en, plan.description?.ar].join(" "));
      if (words.every((word) => text.includes(word))) items.push(plan);
    }

    if (!result.hasMore) return { items, total: items.length, page: 1, perPage: result.perPage, hasMore: false };
    if (result.page !== current || !result.items.length) break;
  }

  throw new Error("Unable to search the full therapy catalog.");
}

export function TherapySearch({ query, action, ar }: { query: string; action: string; ar: boolean }) {
  const label = ar ? "ابحث في الخطط العلاجية" : "Search therapy plans";
  return (
    <form className={s.search} action={action} method="get" role="search">
      <Search size={20} aria-hidden="true" />
      <input name="q" type="search" aria-label={label} placeholder={label} defaultValue={query} maxLength={100} />
      {query && <a href={action}>{ar ? "مسح" : "Clear"}</a>}
      <button type="submit">{ar ? "بحث" : "Search"}</button>
    </form>
  );
}

export function TherapyPlanImage({ src }: { src: string | null }) {
  if (!src) return null;
  try {
    const url = new URL(src, "https://dashboard.zuwara.sa");
    if (url.origin !== "https://dashboard.zuwara.sa" || url.username || url.password || !/^\/(storage|asset)\//.test(url.pathname)) return null;
    return (
      <div className={s.image}>
        <SafeImage src={url.href} alt="" fill sizes="(max-width: 650px) 100vw, (max-width: 1100px) 50vw, 33vw" fallbackIcon="heart" />
      </div>
    );
  } catch {
    return null;
  }
}

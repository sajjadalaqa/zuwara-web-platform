import type { Bi, Block } from "@/data/blog";

// These articles are published with English and Arabic in the same API record.
const guides: Record<number, { en: string; ar: string; path: string; labels: Bi }> = {
  17: {
    en: "Learn what to expect in a family counselling session and how to choose a time and consultant for your family.",
    ar: "تعرّف على ما يجري في جلسة الإرشاد الأسري وكيفية اختيار المختص والموعد المناسب لأسرتك.",
    path: "/healthcare/specialties/family-marital-counseling-53",
    labels: { en: "Browse family counselling consultants", ar: "تصفّح مختصي الإرشاد الأسري والزواجي" },
  },
  18: {
    en: "Explore home nursing services in Saudi Arabia and find out what to ask a provider before arranging a visit.",
    ar: "تعرّف على خدمات التمريض المنزلي في السعودية والأسئلة التي يمكنك طرحها على مقدم الخدمة قبل الزيارة.",
    path: "/services/nurse-visit",
    labels: { en: "Explore home nursing visits", ar: "استعرض الزيارات التمريضية المنزلية" },
  },
  19: {
    en: "See how a home laboratory visit works, what to ask before your appointment and where to look for your results.",
    ar: "تعرّف على خطوات زيارة المختبر المنزلي وكيفية الاستعداد للموعد وأين تجد نتائج التحاليل.",
    path: "/services/laboratory",
    labels: { en: "Explore laboratory services", ar: "استعرض خدمات المختبر" },
  },
  20: {
    en: "A guide for parents to online pediatric appointments, including what information to gather and what questions to ask.",
    ar: "دليل للوالدين حول الاستشارة عن بُعد مع طبيب الأطفال، والمعلومات والأسئلة التي يمكن تجهيزها قبل الموعد.",
    path: "/specialties/pediatrics",
    labels: { en: "Explore pediatric consultations", ar: "تعرّف على استشارات طب الأطفال" },
  },
  21: {
    en: "Find out what happens during an online psychiatry appointment and prepare questions for your first consultation.",
    ar: "تعرّف على ما يجري خلال استشارة الطبيب النفسي عن بُعد وكيفية تجهيز أسئلتك للموعد الأول.",
    path: "/healthcare/specialties/psychiatry-48",
    labels: { en: "Browse psychiatry consultants", ar: "تصفّح مختصي الطب النفسي" },
  },
  22: {
    en: "Explore online therapy in Saudi Arabia, how to choose a specialist and what to ask in your first session.",
    ar: "تعرّف على العلاج النفسي عن بُعد في السعودية وكيفية اختيار المختص والأسئلة التي يمكنك طرحها في الجلسة الأولى.",
    path: "/healthcare/specialties/psychology-49",
    labels: { en: "Browse psychology consultants", ar: "تصفّح مختصي علم النفس" },
  },
  23: {
    en: "Learn how online consultations and home lab visits work in Saudi Arabia and how to prepare for an appointment.",
    ar: "تعرّف على طريقة إجراء الاستشارات عن بُعد وزيارات المختبر المنزلي في السعودية وكيفية الاستعداد للموعد.",
    path: "/services/virtual-consultations",
    labels: { en: "Explore virtual consultations", ar: "تعرّف على الاستشارات عن بُعد" },
  },
};

export function guideFor(id: number) {
  return guides[id];
}

export function guideAtPath(path: string) {
  const match = Object.entries(guides).find(([, guide]) => guide.path === path);
  return match ? Number(match[0]) : null;
}

export function articleTitle(value: string): Bi {
  const parts = value.split("|").map(part => part.trim());
  if (parts.length === 2 && /[A-Za-z]/.test(parts[0]) && /\p{Script=Arabic}/u.test(parts[1])) {
    return { en: parts[0], ar: parts[1] };
  }
  return { en: value, ar: value };
}

export function articleSections(blocks: Block[], locale: string): Block[] {
  // Split only clearly paired sections. Retain all blocks on ambiguous input.
  const scripts = blocks.map(block => {
    const value = block.type === "ul" ? block.items.map(item => item.en).join(" ") : block.text.en;
    return /\p{Script=Arabic}/u.test(value) ? "a" : /[a-z]/i.test(value) ? "e" : "?";
  }).join("");
  if (!/^e{2,}a{2,}$/.test(scripts)) return blocks;
  const split = scripts.indexOf("a");
  return locale === "ar" ? blocks.slice(split) : blocks.slice(0, split);
}

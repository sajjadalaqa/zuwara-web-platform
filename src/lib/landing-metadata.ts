import { pageAlternates, publicMetadata } from "./seo";

const copy = {
  "/": {
    en: ["Zuwara – Online consultations and home services in Saudi Arabia", "Compare consultants, fees and available times. Book an online consultation or explore home visits available in your area in Saudi Arabia."],
    ar: ["زوارة – استشارات عن بُعد وخدمات منزلية في السعودية", "قارن بين الاستشاريين حسب التخصص والمواعيد والرسوم، واحجز استشارة عن بُعد أو استعرض خدمات الزيارات المنزلية المتاحة في منطقتك."],
  },
  "/about": {
    en: ["About Zuwara", "Learn how Zuwara helps people in Saudi Arabia find consultants, manage appointments and arrange home visits."],
    ar: ["عن زوارة", "تعرّف على زوارة وكيف تساعدك في اختيار الاستشاري وإدارة مواعيدك وطلب زيارة منزلية في السعودية."],
  },
  "/healthcare": {
    en: ["Online healthcare consultations", "Explore medical specialties, compare consultant profiles and choose an available appointment for an online consultation."],
    ar: ["الاستشارات الصحية عن بُعد", "تصفّح التخصصات الصحية، وقارن بين ملفات الاستشاريين واختر موعدًا متاحًا لاستشارتك عن بُعد."],
  },
  "/healthcare/consultants": {
    en: ["Consultant directory and online booking", "Find a consultant by specialty. Compare appointment times, session lengths and fees before you book."],
    ar: ["دليل الاستشاريين وحجز استشارة عن بُعد", "اختر التخصص وقارن بين الاستشاريين حسب مدة الجلسة والرسوم والمواعيد المتاحة قبل الحجز."],
  },
  "/healthcare/specialties": {
    en: ["Healthcare specialties and consultants", "Explore healthcare specialties and find consultants offering appointments in each field."],
    ar: ["التخصصات الصحية والاستشاريون", "استعرض التخصصات الصحية وتعرّف على الاستشاريين المتاحين في كل تخصص ومواعيدهم."],
  },
  "/contact": {
    en: ["Contact Zuwara", "Contact the Zuwara team about appointments, home visits or your account. Find contact details and send a message."],
    ar: ["تواصل مع زوارة", "تواصل مع فريق زوارة للاستفسار عن المواعيد والزيارات المنزلية والحساب. اختر وسيلة التواصل المناسبة أو أرسل رسالة."],
  },
  "/download": {
    en: ["Download the Zuwara patient app", "Get the Zuwara app for iPhone or Android to manage appointments, follow home visit requests and view available reports."],
    ar: ["تحميل تطبيق زوارة للمرضى", "حمّل تطبيق زوارة على آيفون أو أندرويد لإدارة مواعيدك ومتابعة طلبات الزيارات المنزلية والاطّلاع على التقارير المتاحة."],
  },
  "/faq": {
    en: ["Frequently asked questions", "Find answers about choosing a consultant, booking for a family member, confirming payments and using Zuwara in Arabic or English."],
    ar: ["الأسئلة الشائعة", "اعثر على إجابات عن اختيار الاستشاري والحجز لأحد أفراد الأسرة وتأكيد الدفع واستخدام زوارة بالعربية أو الإنجليزية."],
  },
  "/help": {
    en: ["Booking and account support", "Get help with consultation bookings, payments, home visits and finding reports in your account."],
    ar: ["المساعدة في الحجز والحساب", "احصل على مساعدة بشأن حجز الاستشارات والدفع والزيارات المنزلية والوصول إلى تقاريرك في حسابك."],
  },
  "/how-it-works": {
    en: ["How to book with Zuwara", "Follow the steps to choose a consultant, schedule an appointment or request a service at home."],
    ar: ["طريقة الحجز في زوارة", "تعرّف خطوة بخطوة على طريقة اختيار الاستشاري وتحديد الموعد أو طلب خدمة منزلية."],
  },
  "/services": {
    en: ["Consultations and home care services", "Review online consultations, therapy sessions, home nursing and laboratory services before choosing a service."],
    ar: ["الاستشارات وخدمات الرعاية المنزلية", "تعرّف على الاستشارات عن بُعد وجلسات العلاج والتمريض المنزلي وخدمات المختبر قبل اختيار الخدمة."],
  },
  "/home-services": {
    en: ["Home healthcare services in Saudi Arabia", "Browse home visit services by category and check which providers are available at your address."],
    ar: ["خدمات الرعاية الصحية المنزلية في السعودية", "استعرض خدمات الزيارة المنزلية حسب الفئة وتحقّق من مقدمي الخدمة المتاحين في منطقتك."],
  },
  "/categories": {
    en: ["Browse home service categories", "Choose a category to explore available home services and compare options for your next visit."],
    ar: ["فئات الخدمات المنزلية", "اختر فئة الخدمة لاستعراض الخدمات المنزلية المتاحة ومقارنة الخيارات لزيارتك القادمة."],
  },
  "/provider": {
    en: ["Home visit providers", "Compare home service providers and review the services each offers before requesting a visit."],
    ar: ["مقدمو خدمات الزيارات المنزلية", "قارن بين مقدمي خدمات الزيارات المنزلية وتعرّف على الخدمات التي يقدمها كل منهم قبل طلب الزيارة."],
  },
  "/therapy": {
    en: ["Online therapy sessions and plans", "Explore therapy plans, read about each program and check available session times with a consultant."],
    ar: ["جلسات وبرامج العلاج النفسي عن بُعد", "استعرض برامج العلاج النفسي وتعرّف على تفاصيل كل برنامج ومواعيد الجلسات المتاحة مع المختصين."],
  },
  "/blog": {
    en: ["Health guides and patient resources", "Read practical guides to online consultations, mental health services, home nursing and laboratory visits in Saudi Arabia."],
    ar: ["مدونة زوارة الصحية", "اقرأ أدلة عن الاستشارات عن بُعد وخدمات الصحة النفسية والتمريض المنزلي والزيارات المخبرية في السعودية."],
  },
} as const;

export function landingMetadata(locale: string, path: keyof typeof copy) {
  const [title, description] = copy[path][locale === "ar" ? "ar" : "en"];
  return publicMetadata(locale, pageAlternates(locale, path), title, description);
}

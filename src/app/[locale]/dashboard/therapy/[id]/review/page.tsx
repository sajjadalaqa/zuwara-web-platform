import { getLocale } from "next-intl/server";
import { requireSession } from "@/lib/auth/session";
import TherapyReview from "./TherapyReview";

export default async function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, locale] = await Promise.all([params, getLocale(), requireSession()]);
  return <TherapyReview id={id} ar={locale === "ar"} />;
}
